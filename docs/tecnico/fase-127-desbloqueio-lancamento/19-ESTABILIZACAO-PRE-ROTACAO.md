# 19 — Estabilização pré-rotação

## 1. Riscos identificados

**Risco real, confirmado por leitura de código e do runbook operacional (`docs/operations/deployment-runbook.md`, seções 3.2/3.2.1):** o Job de pre-deploy `imob2` roda `scripts/migrate-deploy.ts` em **qualquer** deploy da DigitalOcean App Platform — e uma troca de variável de ambiente (como a rotação de `DATABASE_URL` planejada em 127-A1) **dispara um deploy** (comportamento documentado da própria DO, usado nesta e em todas as rotações anteriores de secrets deste projeto — ver `docs/operations/secrets-rotation.md`). Antes desta correção, `migrate-deploy.ts` aplicava migrations pendentes **incondicionalmente** sempre que executava.

**Consequência prática**: rotacionar a credencial Neon, por si só — sem nenhum código novo, sem intenção de mexer em schema —, aplicaria as 3 migrations pendentes em produção como efeito colateral, **antes** de existir um backup real verificado dessa mudança (127-A2/127-A3 ainda não executados). Era exatamente o acoplamento indevido entre "rotação de credencial" e "mudança de schema" que a diretriz do proprietário pediu para resolver antes de autorizar a troca de senha.

## 2. Causa técnica

`scripts/migrate-deploy.ts` não tinha nenhum mecanismo para distinguir "este deploy deve aplicar migrations" de "este deploy só muda configuração" — a única pergunta que o script fazia era "`DATABASE_URL` está presente?", nunca "este é um deploy de schema?".

## 3. Correção implementada

Extraída a decisão para uma função pura e testável, `decidirAcaoMigrateDeploy()`, em `src/lib/migrate-deploy-decisao.ts`, consumida por `scripts/migrate-deploy.ts`. A execução agora exige a variável `MIGRATE_DEPLOY_MODE`, com exatamente dois valores válidos — **sem padrão implícito em nenhuma direção**:

| `MIGRATE_DEPLOY_MODE` | Efeito |
|---|---|
| `"apply"` | Comportamento normal — aplica migrations pendentes (`prisma migrate deploy`). Usado em deploys com código novo. |
| `"skip-intentional"` | Pula migrations intencionalmente, exit 0, deploy prossegue normalmente. Usado em deploys cujo único propósito não envolve schema (ex.: a rotação de credencial de 127-A1). |
| Ausente ou qualquer outro valor | **Erro, exit 1** — bloqueia o Job (e portanto o deploy, pela semântica `PRE_DEPLOY` da DO), forçando uma decisão explícita em vez de aplicar ou pular por omissão. |

Por que um terceiro estado de erro, em vez de só dois modos com um padrão: um padrão implícito em qualquer direção reintroduziria um risco — "aplicar por padrão" mantém o problema original; "pular por padrão" reintroduz os dois incidentes de schema desatualizado documentados no runbook (seção 3.1), porque um deploy de código novo que esquecesse de setar o modo simplesmente nunca aplicaria a migration que o acompanha.

## 4. Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `src/lib/migrate-deploy-decisao.ts` (novo) | Função pura `decidirAcaoMigrateDeploy()`, sem I/O, sem banco |
| `src/lib/migrate-deploy-decisao.test.ts` (novo) | 6 testes unitários — os 3 modos, ausência, valor inválido, mensagem de erro |
| `scripts/migrate-deploy.ts` | Consome a decisão antes de chamar `prisma migrate deploy`; comentário de topo atualizado explicando o risco e a correção |

## 5. Proteção contra migrations involuntárias

Mecanismo escolhido: **controle explícito de execução via variável obrigatória**, dentro do próprio script versionado (não uma mudança de configuração só no painel da DO, que não seria auditável nem testável). Compatível com a arquitetura real confirmada: o Job já lê `DATABASE_URL` do ambiente da DO sem nenhuma lógica condicional própria — adicionar uma segunda variável obrigatória ao mesmo Job é a menor mudança capaz de resolver o acoplamento, sem introduzir um novo componente, um novo Job, ou uma mudança silenciosa de fluxo.

**Dependência operacional desta correção**: antes do próximo deploy real (qualquer deploy, não só o de rotação), o Job `imob2` precisará ter `MIGRATE_DEPLOY_MODE` configurado no painel da DO (valor `"apply"` para o caminho normal) — isso é uma ação de configuração no painel, não uma alteração de código adicional, e fica listada como dependência do plano de deploy (`07-PLANO-DEPLOY.md`) e da autorização 127-A5, não da rotação em si.

## 6. Simulação executada (banco descartável local, nunca produção)

Banco `migrate_deploy_sim` criado no container Postgres local (`projeto-imoveis-db-1`), schema vazio (nenhuma migration aplicada — representa fielmente o pior caso: todas as 78 migrations pendentes).

| Cenário | `MIGRATE_DEPLOY_MODE` | Resultado observado |
|---|---|---|
| 1 — ausente (simula esquecimento) | (não definida) | Exit 1, mensagem de erro exata, **nenhuma tabela criada** (`\dt` → "Did not find any relations") |
| 2 — rotação de credencial (sem código novo) | `skip-intentional` | Exit 0, **nenhuma tabela criada** — prova direta de que um "deploy" pode suceder sem tocar o schema |
| 3 — deploy normal com migrations pendentes | `apply` | Exit 0, as 78 migrations aplicadas, incluindo `organizations.isDemo` (a mais recente) confirmada via `\d organizations` |
| 4 — idempotência (rodar `apply` de novo, schema já em dia) | `apply` | "No pending migrations to apply.", exit 0 — nenhuma reaplicação, nenhum erro |

Banco descartável removido ao final (`DROP DATABASE migrate_deploy_sim`).

## 7. Backup e recuperação

Nenhuma mudança nesta frente desde `04-BACKUP-PRODUCAO.md`/`05-RESTAURACAO-ISOLADA.md` (Fase 127 original) — reconfirmado, não repetido: o mecanismo de backup/restauração com criptografia continua testado localmente (53/53 tabelas, com e sem senha correta). **Backup real de produção continua pendente** (127-A2) — esta correção não o substitui, só garante que a rotação da credencial (127-A1), quando executada, não force uma mudança de schema antes desse backup existir.

## 8. Resultados dos testes (gates completos, porque houve alteração real de código)

| Gate | Resultado |
|---|---|
| `npx tsc --noEmit` | Aprovado, sem saída |
| `npm run lint` | Aprovado, sem saída |
| `npm run test` | **3833/3833** (3827 anteriores + 6 novos testes de `decidirAcaoMigrateDeploy`), 203 arquivos, zero falhas |
| `npm run build` | Aprovado |
| Simulação de rotação (seção 6) | 4/4 cenários com o comportamento esperado |

E2E não foi reexecutado — nenhuma rota/página/fluxo de usuário foi alterado (a mudança é só num script operacional de infraestrutura, fora do alcance do Playwright).

## 9. Integridade do Git

HEAD ainda `a570b6e`. Único arquivo de código modificado nesta execução: `scripts/migrate-deploy.ts`. Dois arquivos novos: `src/lib/migrate-deploy-decisao.ts` e seu teste. Nenhum commit, push ou deploy. `src/app/layout.tsx` e `public/demo-fotos/` intocados (confirmado em `git status --short`).

## 10. Dependências de produção que ainda exigem ação real

1. Configurar `MIGRATE_DEPLOY_MODE` no Job `imob2` no painel da DO (valor a decidir no momento de cada deploy — `apply` ou `skip-intentional`), **antes** do primeiro deploy pós-Fase-127. Até lá, qualquer deploy real falharia o Job por ausência da variável (comportamento intencional — é o próprio mecanismo de proteção funcionando, não um bug).
2. Backup real de produção (127-A2) — ainda não executado.
3. Restauração de verificação com esse backup (127-A3) — ainda não executada.
4. A rotação de credencial em si (127-A1) — ainda não executada; agora pode ser feita com `MIGRATE_DEPLOY_MODE=skip-intentional` no deploy que ela disparar, sem risco de aplicar migrations antes do backup existir.

## 11. Plano final de rotação (atualizado)

Sequência revisada, incorporando a correção desta execução:

1. **Backup real de produção** (127-A2), com a credencial atual ainda válida — não depende da rotação, pode ocorrer primeiro ou em paralelo.
2. **Restauração de verificação** desse backup (127-A3).
3. Configurar `MIGRATE_DEPLOY_MODE=skip-intentional` no Job `imob2` (painel DO) — preparação para o próximo passo.
4. Reset de senha da role Neon (127-A1), exatamente como descrito em `18-EXECUCAO-127-A1.md`.
5. Atualizar `DATABASE_URL` no serviço web e no Job `imob2` (painel DO).
6. Redeploy (automático). Com `MIGRATE_DEPLOY_MODE=skip-intentional`, o Job passa sem tocar o schema — valida só a credencial.
7. Validar `/api/admin/diagnostics` → `banco: { ok: true }`.
8. Quando o deploy real com código novo e as migrations pendentes for autorizado (127-A5): mudar `MIGRATE_DEPLOY_MODE` para `apply` nesse deploy específico, com o backup de 1-2 já existindo como rede de segurança.

## 12. Critérios que precisam ser atendidos antes da troca da senha Neon

- [x] Comportamento do Job `imob2` confirmado (documentação operacional existente + leitura do script).
- [x] Risco de migrations involuntárias tecnicamente tratado e testado (seção 6).
- [x] Correção local testada (tsc/lint/3833 testes/build).
- [x] Simulação de rotação validada em banco descartável.
- [x] Procedimentos de recuperação preparados (seção 11 do `03-PLANO-ROTACAO.md`, inalterados — reset de senha não tem "credencial antiga residual" para reverter).
- [x] Nenhuma regressão técnica conhecida.
- [x] Dependências para operações reais explícitas (seção 10 acima).
- [ ] **Ainda real e pendente, fora do alcance desta sessão**: configurar `MIGRATE_DEPLOY_MODE` no painel da DO é uma ação real em produção — só pode ser feita pelo proprietário, com acesso ao painel. Até lá, o próximo deploy real falharia o Job por design, o que é seguro (bloqueia, não aplica errado) mas precisa ser feito antes do deploy, não depois.

## Limitação registrada (seção 12 do briefing desta execução)

A existência e o nome exato do Job `imob2`, bem como seu comportamento diante de uma troca de variável de ambiente isolada (sem novo código), **não podem ser verificados diretamente a partir desta sessão** — não há acesso ao painel/API da DigitalOcean. A conclusão desta seção se apoia em: (a) o comportamento documentado e publicamente conhecido da DigitalOcean App Platform (troca de env var redeploya o componente afetado); (b) a evidência operacional já registrada em `docs/operations/deployment-runbook.md` (seção 3.2.1) de execuções anteriores do Job; (c) informação do responsável pelo ambiente de que o Job existe com esse nome e comando. Não é uma leitura de configuração real — é a conclusão mais simples compatível com os fatos disponíveis, a mesma base de evidência que o runbook já usa desde sua criação.

---

**127-A1 — PREPARAÇÃO E VALIDAÇÃO DO PROCEDIMENTO CONCLUÍDAS (REVISADAS); ROTAÇÃO REAL AGUARDANDO AUTORIZAÇÃO.**

A senha Neon não foi alterada, resetada ou utilizada nesta execução. Nenhuma credencial de produção foi tocada.
