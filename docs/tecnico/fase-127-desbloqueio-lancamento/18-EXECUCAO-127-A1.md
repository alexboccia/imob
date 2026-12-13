# 18 — Execução 127-A1: rotação de credencial Neon (preparação e validação do procedimento)

Aprofunda `02-CREDENCIAIS-NEON.md` e `03-PLANO-ROTACAO.md` com o diagnóstico de arquitetura, a estratégia recomendada com sua justificativa técnica, e a sequência exata de operações. Nenhuma ação real foi executada — apenas investigação de código local e leitura de documentação.

> **Atualização**: esta investigação revelou um risco real — o Job de pre-deploy `imob2` roda em qualquer deploy, inclusive um disparado só pela troca de `DATABASE_URL` prevista aqui, e aplicava migrations pendentes incondicionalmente. Esse risco foi corrigido e testado em `19-ESTABILIZACAO-PRE-ROTACAO.md`, que também revisa a sequência da seção 4 abaixo (o backup real passa a vir *antes* da rotação, não depois). Este documento permanece como o diagnóstico de arquitetura original; `19-ESTABILIZACAO-PRE-ROTACAO.md` é a referência para a sequência final.

## 1. Arquitetura de conexão confirmada

- Uma única variável, `DATABASE_URL`, usada em todo o projeto (`prisma.config.ts:13`, `src/lib/prisma.ts:102`, e todos os scripts que tocam o banco). **Não existe `DIRECT_URL`/`directUrl`** — confirmado por grep em `prisma/` e `src/`; reconfirmado nesta execução, nenhuma segunda connection string a rastrear.
- Nenhum arquivo de infraestrutura-como-código (`app.yaml`/spec da DigitalOcean) existe neste repositório — a configuração de variáveis de ambiente da DO vive só no painel, fora do alcance desta sessão para leitura ou alteração.
- `scripts/migrate-deploy.ts` é o único consumidor que roda **antes** da aplicação subir (Job de pre-deploy `imob2`, nome confirmado em `docs/operations/deployment-runbook.md`, `production-checklist.md` e nos relatórios das Fases 120/125) — por isso ele precisa da credencial nova atualizada **no mesmo momento** que o serviço web, nunca depois.
- Validação de conectividade real já existe e é somente leitura: `checarBancoDeDados()` (`src/lib/health.ts:34`) executa `SELECT 1` com timeout de 3s — zero escrita, zero risco de efeito colateral, exposto autenticado em `/api/admin/diagnostics` e publicamente (sem detalhe) em `/api/health`.

## 2. Dependências encontradas

| Dependência | Detalhe |
|---|---|
| App web (DigitalOcean) | Consome `DATABASE_URL` em runtime — precisa da variável atualizada antes do próximo request após o redeploy |
| Job `imob2` (pre-deploy) | Consome a mesma variável para `prisma migrate deploy` — se desatualizado, o deploy falha ao conectar, **não** corrompe dados (só não aplica) |
| `/api/admin/diagnostics` | Única validação automatizada pós-rotação disponível hoje — autenticada, restrita a OWNER/ADMIN |
| `scripts/health-check-deep.ts` | Validação adicional fora do runtime da aplicação, exige `DATABASE_URL` exportada manualmente no ambiente de quem executa |
| Scripts administrativos (`bootstrap-starter-p9.ts`, `reconciliar-planos-p9.ts`, `seed-platform-operator.ts`, `reset-platform-operator-password.ts`) | Só tocam produção se alguém os executar manualmente apontando para lá — nenhum roda automaticamente; não exigem ação na rotação em si, só ficam "desatualizados" se alguém tentar usá-los contra produção com a credencial antiga depois da revogação (comportamento esperado e correto: devem falhar) |
| `scripts/backup-postgres.sh`/`restore-postgres-test.sh` | Mesma relação — não têm a credencial embutida, recebem via env no momento da execução |

## 3. Estratégia recomendada

**Estratégia A — sobreposição temporária — recomendada, com uma variante mais segura que a prevista no `03-PLANO-ROTACAO.md`:**

A Neon permite **duas formas diferentes** de "criar uma credencial nova", com perfis de risco distintos:

1. **Resetar a senha da role existente** (`neondb_owner` ou equivalente) — a Neon oferece isso como ação de um clique no painel ("Reset password"). O nome da role e todas as suas permissões, ownership de tabelas e GRANTs **não mudam** — só a senha. **Este é o caminho recomendado**: elimina por completo o risco de "a nova credencial não reproduz as permissões da antiga", porque não há credencial nova — é a mesma role com senha nova.
2. **Criar uma role nova** com outro nome — exigiria replicar ownership de todas as tabelas (geralmente pertencentes à role usada nas migrations) e todos os GRANTs, risco real de permissão insuficiente para `ALTER TABLE` em migrations futuras se o ownership não for replicado corretamente. **Não recomendado** para este caso — não há necessidade de separar identidades (não é uma rotação para reduzir escopo de permissão, é uma rotação por exposição do segredo).

Recomendação: **opção 1 (reset de senha da role atual)** — mesma superfície de permissão, sem risco de ownership, procedimento mais simples e mais rápido no painel Neon. A sobreposição temporária continua existindo (a senha antiga some do painel, mas conexões já abertas com ela podem continuar válidas por um curto período dependendo do pooler — por isso a ordem "validar antes de assumir que está tudo migrado" permanece obrigatória).

**Por que não Estratégia B (janela de manutenção)**: desnecessária — a troca de env var na DO já dispara redeploy automático (comportamento confirmado em `docs/operations/secrets-rotation.md`, usado em todas as rotações anteriores de outros secrets deste projeto), e o reset de senha não derruba conexões existentes instantaneamente na Neon (o pool as mantém até reciclarem). Não há exigência de downtime coordenado para este tipo de rotação.

## 4. Sequência exata de operações (nenhuma executada)

1. Painel Neon → projeto de produção → Roles → role atual → **Reset password**. Copiar a nova connection string completa exibida pela própria Neon (já vem com a senha nova embutida).
2. Colar a connection string nova **diretamente** no campo de variável de ambiente da DigitalOcean (nunca em arquivo, chat, ou documento) — dois lugares: App-level Environment Variables do serviço web, e as variáveis do Job `imob2` (confirmar no painel se o Job referencia a mesma variável ou tem sua própria cópia — isso só é visível dentro do painel DO, não no repositório).
3. Aguardar o redeploy automático concluir (serviço web).
4. Validar: `GET /api/admin/diagnostics` autenticado como OWNER/ADMIN → confirmar `banco: { ok: true }`.
5. Validar o Job: disparar manualmente uma execução do Job `imob2` (ou aguardar o próximo deploy) e confirmar que `prisma migrate deploy` conecta e reporta "no pending migrations" ou aplica as pendentes com sucesso (ver `06-MIGRATIONS-PENDENTES.md` para o que é esperado nesse momento).
6. Opcional, fora do runtime: `scripts/health-check-deep.ts` com a `DATABASE_URL` nova exportada manualmente no ambiente de quem executa (nunca salva em arquivo).
7. **Só depois de 4 e 5 confirmados**: nada a revogar separadamente nesta estratégia — o reset de senha já invalida a senha antiga no mesmo instante em que a nova é gerada (não existe uma "credencial antiga" residual para revogar depois, ao contrário da Estratégia B original do `03-PLANO-ROTACAO.md`, que previa criar uma credencial adicional e revogar a antiga depois). Isso também significa que o passo 1 é o momento de maior risco — qualquer processo ainda usando a senha antiga para abrir uma conexão **nova** falha a partir desse instante, mesmo antes do redeploy da DO concluir.

## 5. Riscos

| Risco | Mitigação |
|---|---|
| Período entre o reset de senha (passo 1) e o redeploy concluir (passo 3) em que a aplicação em produção ainda roda com a senha antiga na memória | Curto (reset + propagação de env var + rebuild, tipicamente minutos) — conexões já abertas no pool da aplicação continuam válidas até reciclarem ou até a aplicação reiniciar; novas conexões após o reset falham até o redeploy concluir. Risco aceito como inerente a este tipo de rotação, sem solução "zero gap" documentada nem pela própria Neon |
| Esquecer de atualizar o Job `imob2` além do serviço web | Checklist explícito no passo 2; validação dedicada no passo 5 |
| Confundir reset-de-senha com criação de role nova no painel | Passo 1 nomeia a ação exata ("Reset password", não "Create role") |
| Validação (`/api/admin/diagnostics`) apontar falso-positivo por cache | O endpoint executa `SELECT 1` real a cada chamada, sem cache (`src/lib/health.ts:34`) — não há esse risco |

## 6. Plano de recuperação

1. **Senha nova rejeitada / app não conecta após o redeploy**: o reset de senha já invalidou a antiga — não há "reverter para a antiga". Repetir o reset (gerar outra senha nova), atualizar a env var de novo, redeploy de novo. Nenhum dado é afetado em nenhum momento (rotação de senha não toca dados).
2. **Job `imob2` falha por env var desatualizada**: atualizar a variável do Job especificamente (pode ter ficado dessincronizada da do serviço web) e disparar o Job manualmente de novo — falha do Job não aplica migrations parcialmente (Prisma `migrate deploy` falha atômico por migration).
3. **`/api/admin/diagnostics` não acessível para validar** (ex: sessão OWNER/ADMIN expirada): usar `scripts/health-check-deep.ts` localmente com a `DATABASE_URL` nova exportada manualmente como alternativa de validação fora do runtime.

## 7. Testes preparados

Nenhum script novo foi necessário — reconfirmado: `/api/admin/diagnostics` (`checarBancoDeDados`, só leitura) e `scripts/health-check-deep.ts` já cobrem exatamente a verificação necessária. Nenhum teste adicional foi escrito nesta execução porque nenhum deles precisa de alteração para validar uma rotação de senha (a role continua a mesma).

## 8. Requisitos de acesso (que esta sessão não possui)

- Acesso ao painel Neon do projeto de produção (Roles → Reset password).
- Acesso ao painel DigitalOcean App Platform (Settings → App-level Environment Variables do serviço web **e** do Job `imob2`).
- Sessão autenticada como OWNER/ADMIN na aplicação em produção, para chamar `/api/admin/diagnostics` após o redeploy.

## 9. Ações que dependem do proprietário

Todas as 6 operações da seção 4 — nenhuma pode ser executada por esta sessão sem os acessos da seção 8.

## 10. Integridade confirmada

HEAD ainda `a570b6e` (confirmado nesta execução). Nenhum arquivo de código alterado — esta execução foi só investigação e documentação. `src/app/layout.tsx` e `public/demo-fotos/` não tocados.

---

## 127-A1 — PREPARAÇÃO E VALIDAÇÃO DO PROCEDIMENTO CONCLUÍDAS; ROTAÇÃO REAL AGUARDANDO AUTORIZAÇÃO.

Não executar 127-A2, 127-A3, migrations de produção ou deploy automaticamente a partir desta conclusão.
