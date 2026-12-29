# Fase 151.4 — Onboarding de clientes

## Escopo entregue

Estende o checklist de onboarding já existente desde a Fase P.10
(`src/lib/platform/onboarding.ts`, `resolverOnboarding`) — **nenhum
checklist novo foi criado do zero**, confirmando antes de implementar
que a arquitetura existente já cobria boa parte do pedido (brief, seção
3: "não duplique modelos, componentes ou regras de negócio que já
existam").

### O que já existia e foi preservado sem alteração de comportamento

- Itens automáticos: organização criada, plano, owner, branding,
  subdomínio syntaks, domínio cadastrado/DNS/verificado/HTTPS, e-mail
  configurado/verificado.
- `PublicationStatus` (`PRONTO`/`PENDENTE_OWNER`/`PENDENTE_DOMINIO`/
  `PENDENTE_EMAIL`) — continua controlando só a prontidão do site
  público, inalterado.

### O que foi adicionado

- **2 etapas automáticas novas**: "Assinatura configurada" (existe
  `Subscription` para a organização) e "Primeiros imóveis cadastrados"
  (`Property` count > 0) — calculadas, nenhum dado persistido.
- **2 etapas manuais** (não existe forma de derivar automaticamente):
  "Treinamento do cliente realizado" e "Implantação concluída" — cada
  uma com data de conclusão, operador responsável e observação livre.
- **Marcação de "domínio personalizado não aplicável"**: quando a
  organização usa o subdomínio padrão de propósito (exemplo textual do
  próprio brief), a etapa de domínio sai do denominador do percentual —
  nunca conta como pendência de uma feature que a organização nunca quis
  adotar. Domínio CUSTOM cadastrado sempre vence essa marcação (não dá
  pra marcar como "não aplicável" uma organização que já tem domínio).
- **`StatusImplantacao`** (`NAO_INICIADA`/`EM_ANDAMENTO`/
  `COM_PENDENCIAS`/`CONCLUIDA`) — nomenclatura própria, deliberadamente
  distinta de `Organization.active` (status operacional) e
  `Subscription.status` (status financeiro), conforme pedido
  explicitamente no brief.
- **`percentualConclusao`** — só sobre etapas `aplicavel: true`.

## 1. Migration (aditiva, sem dados destruídos)

Uma tabela nova, `onboarding_manual_steps`
(`OnboardingManualStep`), `organizationId` + `chave` únicos, FK RESTRICT
para `Organization` e `PlatformOperator`. Migration
`20261229200710_fase_151_4_onboarding_manual_step` contém só
`CREATE TABLE`/`CREATE INDEX`/`ADD FOREIGN KEY` — nenhum `DROP`,
nenhuma alteração em tabela existente. Verificado por leitura do SQL
gerado antes de aplicar.

Antes de criar a migration, confirmei (seção 12 do brief, "verifique se
a estrutura existente já atende") que não havia nenhum campo ou tabela
capaz de representar "este operador marcou esta etapa manual como
concluída, nesta data, com esta observação" — só então a migration foi
justificada.

## 2. Regras de negócio

- Etapas automáticas nunca gravam nada em `OnboardingManualStep` —
  continuam 100% calculadas (preserva a filosofia original, P.10.7.1:
  "preferência: calcular automaticamente o máximo possível").
- "Não marque treinamentos ou atividades manuais como concluídos sem
  registro explícito" (brief) — `concluidoEm` só é preenchido quando o
  operador explicitamente submete `concluir=true`; nunca um default
  automático.
- `StatusImplantacao` prioriza, nesta ordem: (1) implantação concluída
  → `CONCLUIDA` sempre vence; (2) progresso ainda no "piso estrutural"
  (organização criada + plano + subdomínio — que toda organização real
  já tem desde a criação) → `NAO_INICIADA`; (3) algo foi cadastrado mas
  ficou pela metade (owner convidado mas nunca ativado, domínio ou
  e-mail cadastrado mas incompleto) → `COM_PENDENCIAS`; (4) caso
  contrário → `EM_ANDAMENTO`.
- "Owner convidado mas ainda não ativou" NÃO é tratado como
  `COM_PENDENCIAS` isoladamente logo após a criação da organização (é o
  estado normal do próximo passo) — só vira pendência combinado com
  outro sinal de que algo mais já avançou.

## 3. Segurança

- `marcarEtapaOnboarding`/`marcarDominioNaoAplicavel`: `requirePlatformOperator()`
  + `temPapelPlataforma(..., PAPEIS_PLATAFORMA_TUDO)`, mesmo guard de
  toda Server Action do Platform Admin.
- Toda alteração grava `PlatformAuditLog` (`ONBOARDING_STEP_COMPLETED`/
  `ONBOARDING_STEP_REOPENED`/`ONBOARDING_DOMAIN_MARKED_NOT_APPLICABLE`/
  `ONBOARDING_DOMAIN_APPLICABLE_AGAIN`), preservando o histórico de
  alterações administrativas (seção 9 do brief).
- `marcarEtapaOnboarding` rejeita explicitamente `dominio_personalizado`
  (tem action própria, com sua própria regra de negócio) — allowlist
  fechada de chaves, nunca uma string arbitrária do formulário.

## 4. Testes e qualidade

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- `src/lib/platform/onboarding.test.ts`: 12 testes novos (etapas novas,
  manuais, não-aplicável, percentual, todas as 4 transições de
  `StatusImplantacao`) — 31 testes no arquivo, todos passando.
- `tests/integration/platform-onboarding-manual-steps.test.ts` (novo,
  6 testes): marcar/reabrir etapa manual com observação e auditoria,
  rejeição de chave fora da allowlist, rejeição sem sessão válida
  (nada é alterado), marcar domínio não aplicável reduz o denominador,
  domínio já cadastrado bloqueia a marcação.
- `tests/integration/organization-domain.test.ts` (pré-existente): 31
  testes, todos continuam passando sem alteração — confirma que a
  extensão não quebrou o comportamento já homologado de
  `publicationStatus`.
- Suíte completa: **4215/4215 testes passando** (18 novos: 12 unitários
  + 6 de integração).
- `next build`: concluído sem erros.

## 5. Limitações e pendências (explícitas)

- **Filtro de organizações por progresso de implantação** (brief, seção
  151.4: "permita filtrar organizações pelo progresso"): não
  implementado na listagem principal — mesma razão já documentada para
  o filtro global de "perto do limite" (Fase 151.3): calcular
  `StatusImplantacao`/`percentualConclusao` pra TODAS as organizações a
  cada carregamento da listagem paginada seria uma consulta cara,
  incompatível com a restrição de performance do próprio brief. Fica
  registrado como pendência, a resolver com um mecanismo de
  cache/agregação dedicado, não com uma consulta N+1 disfarçada.
- **Integração ao fluxo de criação de organização** (seção 8 do brief,
  cadastro em etapas): não alterado nesta subfase — `organizations/nova`
  continua em uma única tela. O checklist de onboarding já existia e já
  é exibido assim que a organização é criada, independente de quantas
  telas o cadastro usa.
- **Confirmação visual interativa**: não realizada por mim — mesma
  razão já registrada nas fases anteriores. Roteiro: abrir a Visão
  geral de uma organização, marcar "Treinamento do cliente realizado"
  com uma observação, confirmar que o badge de status de implantação
  muda e que a auditoria registra a ação; testar "esta organização não
  vai usar domínio próprio" numa organização sem domínio e confirmar
  que o percentual sobe.
