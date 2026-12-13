# 03 — Separação CRM/Pipeline

Mapeado para: **AUD-121-002** (status: **resolvido**).

## Diagnóstico confirmado

A Fase 121 encontrou que o Pipeline (`src/app/app/pipeline/page.tsx`) e seu link de navegação (`src/app/app/layout.tsx`) checavam `hasModule(organizationId, "crm")`, enquanto o catálogo de módulos (`prisma/seed.ts`/`src/lib/plan-catalog.ts`) já definia um módulo `"pipeline"` separado, corretamente desabilitado para BASICO/STARTER e habilitado a partir do PRO. Como o BASICO tem `"crm"` habilitado, o Pipeline ficava acessível também no BASICO — a diretriz comercial "BASICO mantém CRM, mas não tem Pipeline" nunca foi, de fato, aplicada.

## Correção aplicada

1. `src/app/app/pipeline/page.tsx` — mantida a checagem de `"crm"` existente (sem CRM não há negociação para mostrar) e adicionada uma **segunda** checagem, independente, de `hasModule(organizationId, "pipeline")`. Sem o módulo Pipeline, a página mostra um estado honesto (`ModuloBloqueado`, "Pipeline não incluído no seu plano — disponível nos planos PRO e PREMIUM"), nunca um erro genérico.
2. `src/app/app/layout.tsx:44` — o item de navegação do Pipeline passou de `modulo: "crm"` para `modulo: "pipeline"`, para que o link também desapareça do menu quando o módulo não está habilitado (consistência entre UI e backend, pedida explicitamente pelo briefing: "proteger backend, APIs, rotas e interface").

## CRM do BASICO preservado

Nenhuma funcionalidade do CRM foi removida ou alterada: Clientes, negociações, agenda, analytics e carteira de comissões continuam gated por `"crm"`, exatamente como antes. A única mudança de comportamento é que o **board do Pipeline** (antes acessível a qualquer organização com CRM) passa a exigir também o módulo Pipeline — e esse módulo já estava corretamente configurado como ausente do BASICO desde a criação do catálogo, só nunca tinha sido lido por código nenhum.

## Acesso por URL direta

A checagem fica no corpo do Server Component da página (`PipelinePage`), que roda no servidor antes de qualquer renderização — uma organização sem o módulo Pipeline que tentar acessar `/app/pipeline` diretamente pela URL recebe o mesmo estado `ModuloBloqueado`, nunca o conteúdo real. Não há rota de API separada para o Pipeline (ele consome as mesmas Server Actions do CRM, já gated por `"crm"`).

## Regressão de infraestrutura de teste encontrada e corrigida

O catálogo de módulos usado pela suíte E2E (`prisma/seed-e2e.ts`) nunca incluía `"pipeline"` em nenhum plano de teste — nem no "plano completo (todos os módulos)" usado pela organização principal dos testes. Como `garantirPlano()` só cria uma linha `PlanModule` para os códigos explicitamente listados, isso significava que, com a correção acima, **todos os testes E2E que acessam `/app/pipeline` passariam a ser bloqueados**, mesmo usando o plano "completo". Corrigido adicionando `"pipeline"` à lista de módulos habilitados do plano completo de E2E, e adicionando `"pipeline"` explicitamente à lista de módulos desabilitados do plano básico de E2E (mais claro que a ausência implícita).

## Testes

- `src/lib/entitlements.test.ts`, `tests/integration/pipeline.test.ts`, `tests/integration/escopo-comercial.test.ts` — 126 testes, todos aprovados após a mudança (nenhum destes testava o gate de módulo da página diretamente, então não precisaram de alteração).
- Suíte completa (3821 testes) aprovada depois da correção do seed E2E.
- Suíte E2E completa (Playwright) — ver `12-TESTES.md` para o resultado real da execução.
