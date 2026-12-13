# 05 — CRM e Pipeline (comportamento após a separação de módulos)

## BASICO

- **CRM permanece funcional**: `escopo-comercial.test.ts` e os testes de `clientes/actions.ts` (14+ arquivos de integração, cobertos pela suíte completa) continuam aprovados sem alteração — a checagem de `hasModule(organizationId, "crm")` em Clientes, Agenda, Analytics e carteira de comissões não foi tocada.
- **Clientes permanecem acessíveis conforme permissões**: inalterado.
- **Pipeline não fica disponível**: confirmado por `prisma/seed-e2e.ts` — o plano básico de E2E tem `"pipeline"` explicitamente em `modulosDesabilitados`, e o plano de produção (`src/lib/plan-catalog.ts`, BASICO) nunca lista `"pipeline"` em `modulosHabilitados`.
- **URLs diretas do Pipeline são protegidas**: a checagem em `src/app/app/pipeline/page.tsx` roda no Server Component, antes de qualquer renderização — uma organização sem o módulo recebe `ModuloBloqueado`, nunca o conteúdo, inclusive por acesso direto à URL (não há como contornar renderizando o componente sem passar pela função).
- **APIs do Pipeline são protegidas**: o Pipeline não tem rotas de API próprias — consome as mesmas Server Actions do CRM (`clientes/actions.ts`), já gated por `"crm"`. Não há uma superfície de API separada que pudesse vazar sem o gate de `"pipeline"`.

## PRO e PREMIUM

- **CRM funcional**: inalterado.
- **Pipeline funcional conforme permissões**: `prisma/seed-e2e.ts` — o plano completo de E2E ganhou `"pipeline"` em `modulosHabilitados` (correção necessária desta fase anterior, revalidada aqui); `src/lib/plan-catalog.ts` — PRO e PREMIUM têm `"pipeline"` habilitado.
- **Dados existentes preservados**: o Pipeline é só uma projeção de leitura de `PropertyInterest` (comentário do próprio código, `pipeline.ts`) — a mudança de gate não toca nenhuma linha de dado, só a autorização de visualização.

## Validações

| Item pedido | Confirmado por |
|---|---|
| Navegação | `src/app/app/layout.tsx` — item de nav usa `modulo: "pipeline"`, desaparece do menu sem o módulo |
| Componentes | `PipelinePage` (Server Component) — gate roda antes de qualquer subcomponente ser montado |
| APIs/backend | Nenhuma rota própria; Server Actions de CRM já gated, ver acima |
| Testes | `src/lib/entitlements.test.ts`, `tests/integration/pipeline.test.ts`, `tests/integration/escopo-comercial.test.ts` — 126 testes, todos aprovados na suíte combinada desta fase |
| Mensagens de acesso negado | "Pipeline não incluído no seu plano — disponível nos planos PRO e PREMIUM" (específica, orientada à ação — mesmo padrão do resto do produto, ver Fase 121 `09-UX-UI.md`) |
| Integrações com negociações | Nenhuma mudança — `PropertyInterest`, `PropertyInterestParticipant/Offer/Payment` continuam acessíveis pelas mesmas Server Actions de CRM, agora também com a guarda de tenant-scoping da Fase 122 (ver `04-SEGURANCA-MULTITENANT.md`) |

## Nenhuma alteração de preço ou limite comercial nesta etapa

Confirmado — a única mudança é a correção técnica do gate (qual módulo é checado), não os valores de `PlanLimit`/`priceMonthlyCents` de nenhum plano.
