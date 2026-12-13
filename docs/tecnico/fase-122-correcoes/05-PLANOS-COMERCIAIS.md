# 05 — Planos comerciais

Mapeado para: **AUD-121-005** (status: **resolvido** — divergência técnica eliminada; **nenhuma** alteração de preço/limite vigente foi aplicada).

## Divergência real confirmada antes de corrigir

`prisma/seed.ts` e `scripts/reconciliar-planos-p9.ts` tinham, cada um, seu próprio literal com a configuração "V1 aprovada" dos planos BASICO/PRO/PREMIUM. Eles haviam **de fato divergido**: o PRO do `seed.ts` inclui o módulo `"custom-domain"` (acrescentado na Fase P.10), mas o PRO de `reconciliar-planos-p9.ts` nunca foi atualizado quando esse módulo nasceu. Como a reconciliação faz `upsert` de **todos** os módulos do catálogo (não só dos que lista), reexecutar esse script depois do `seed.ts` desabilitaria `custom-domain` do PRO silenciosamente — sem nenhuma migration, code review ou log avisando.

## Correção aplicada

Criado `src/lib/plan-catalog.ts` como fonte única: `CATALOGO_MODULOS` (os 17 módulos) e `PLANOS_CATALOGO` (STARTER/BASICO/PRO/PREMIUM com preço, módulos habilitados e limites). Os valores são **exatamente** os que já estavam em `prisma/seed.ts` (a fonte mais completa e mais recentemente atualizada) — nenhum comportamento comercial vigente foi alterado, só centralizado.

`prisma/seed.ts` e `scripts/reconciliar-planos-p9.ts` foram refatorados para importar de `src/lib/plan-catalog.ts`, em vez de manter cada um seu próprio literal. Os dois nunca mais podem divergir entre si — qualquer módulo novo ou ajuste de limite entra em um único lugar.

## Verificação real (não só leitura de código)

Rodado `prisma/seed.ts` do zero contra um banco Postgres descartável (todas as 78 migrations aplicadas, incluindo a nova de comissão — ver `11-MIGRATIONS.md`). Resultado confirmado por query SQL direta:

| Plano | Módulos habilitados |
|---|---:|
| STARTER | 3 |
| BASICO | 3 |
| PRO | 10 (inclui `custom-domain`) |
| PREMIUM | 17 (todos) |

Confirma exatamente a configuração pretendida — nenhum comportamento comercial vigente mudou, e a divergência histórica foi eliminada.

## O que NÃO foi feito, por decisão explícita do briefing

- **Preços/limites propostos** (R$99/199/349; 150/500/1500 imóveis; 15/20/40 fotos; 3/8/20 usuários) — continuam fora de qualquer automação. A arquitetura (`src/lib/plan-catalog.ts`) já suporta aplicá-los no futuro com uma única edição, sem duplicação, quando aprovados.
- **STARTER** foi deixado de fora da reconciliação (sempre nasceu correto na criação, nunca precisou de correção pontual) — preservado como estava.
- **Nenhum plano real, de nenhuma organização existente, foi alterado** — a consolidação toca apenas os dois scripts de definição de catálogo, nunca uma linha de `Plan`/`PlanModule`/`PlanLinit` de uma organização específica.

## Testes

Suíte completa (3821 testes) aprovada após a consolidação. `npx tsc --noEmit` e `npm run lint` sem erros. Verificação end-to-end do seed feita manualmente contra banco descartável (acima), não apenas por teste automatizado — porque `seed.ts` não é exercitado pela suíte de testes (fixtures de teste criam planos via `src/test/fixtures.ts`, não via o seed de produção).
