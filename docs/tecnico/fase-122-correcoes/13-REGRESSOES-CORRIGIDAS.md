# 13 — Regressões corrigidas

Duas regressões reais foram introduzidas pelas próprias correções desta fase, encontradas por rodar a suíte de testes (nunca presumindo que uma correção estava completa só porque o código parecia certo), e corrigidas antes de seguir adiante — exatamente a disciplina pedida pelo briefing ("não esconda falhas modificando expectativas de testes indevidamente").

## 1. `tests/integration/proposta-negociacao.test.ts` — 10 consultas sem `organizationId`

**Causa**: ao adicionar `PropertyInterestOffer` à guarda de tenant-scoping (`02-ISOLAMENTO-MULTITENANT.md`), o arquivo de teste de proposta/negociação, que fazia 10 consultas diretas a `prisma.propertyInterestOffer` sem `organizationId` (nunca um problema antes, porque o modelo não era protegido), passou a falhar com o erro fail-closed esperado.

**Correção**: `organizationId` explícito adicionado a cada uma das 10 consultas, usando a organização correta de cada cenário — inclusive nos dois testes de isolamento (`IDOR` e `escopo restrito`), onde a organização "dona" do dado consultado não é sempre a mesma do operador autenticado, e a correção precisou identificar qual era qual em cada caso antes de aplicar o filtro.

**Por que isto não é mascarar um bug**: a mudança foi exclusivamente no teste, nunca no código de produção (que já passava `organizationId` em todos os call sites reais, confirmado antes da correção em `02-ISOLAMENTO-MULTITENANT.md`). O comportamento validado pelos 20 testes do arquivo não mudou — eles continuam provando exatamente os mesmos fatos de produto, só que agora com uma consulta de verificação que também respeita a guarda de tenant que o resto do produto já respeitava.

**Evidência**: `npx vitest run tests/integration/proposta-negociacao.test.ts` — 20/20 aprovados depois da correção.

## 2. `prisma/seed-e2e.ts` — nenhum plano de teste tinha o módulo "pipeline"

**Causa**: ao corrigir o Pipeline para exigir também o módulo `"pipeline"` (`03-SEPARACAO-CRM-PIPELINE.md`), o plano "completo" usado pela maioria dos cenários E2E nunca tinha esse módulo na lista (`garantirPlano()` só cria uma linha `PlanModule` para módulos explicitamente listados) — todo teste E2E que acessa `/app/pipeline` passaria a ser bloqueado, mesmo organizações com o "plano completo (todos os módulos)".

**Correção**: `"pipeline"` adicionado à lista de módulos habilitados do plano completo de E2E, e explicitamente à lista de desabilitados do plano básico de E2E (clareza, já que a ausência implícita já bastava).

**Por que isto não é mascarar um bug**: a correção ajusta a FIXTURE de teste para refletir a mesma regra comercial que o produto real já tem (BASICO sem Pipeline, PRO/PREMIUM com Pipeline) — não abranda nenhuma asserção, não esconde nenhum comportamento, só corrige um dado de configuração de teste que estava desatualizado desde antes desta fase (o seed de E2E nunca tinha sido atualizado quando o catálogo de produção ganhou o módulo Pipeline).

**Evidência**: suíte unitária/integração completa (3821 testes) aprovada depois da correção; suíte E2E completa — ver `12-TESTES.md` para o resultado real.

## Nenhuma outra regressão encontrada

Todas as demais mudanças desta fase (consolidação de planos, infraestrutura de comissão, arquitetura de billing, cobertura de teste de exclusão) passaram a suíte completa sem exigir nenhum ajuste em teste pré-existente.
