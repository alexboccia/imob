# 02 — Matriz de dependências entre Fases 120 e 122

| Componente | Fase | Depende de | É dependência de |
|---|---|---|---|
| `PlatformStorageCleanupTask` (schema + migration) | 120-D | — | `deletarOrganization` (ambas as fases), `src/app/platform/storage-cleanup/actions.ts` |
| `deletarOrganization` (criação da task) | 120-D (código) / 122 (teste dedicado) | `PlatformStorageCleanupTask` | Nenhuma fase posterior depende dela diretamente |
| `tests/integration/organization-delecao.test.ts` | 122 | `PlatformStorageCleanupTask`, `deletarOrganization` | — |
| `tests/integration/storage-cleanup.test.ts` | 120 | `PlatformStorageCleanupTask` | Colidia com o item acima pelo mesmo motivo (ver `01-INVENTARIO-ALTERACOES.md`) — **dependência de teste encontrada e corrigida nesta fase** |
| `src/lib/orphan-inventory.ts`, `src/lib/legacy-reprocess.ts` | 120-E | `prismaPlatform`, `Media`/`PropertyPresentationMaterial` | Nenhuma dependência de código da Fase 122; só compartilha o mesmo banco de teste |
| `TENANT_SCOPED_MODELS` (6 modelos novos) | 122 | Nenhuma da Fase 120 | `PropertyPresentationMaterial` é consultado por `legacy-e-orfaos-actions.ts` (120-E) via `prismaPlatform` — **via de escape que não passa pela extensão, confirmado continuar funcionando (ver `04-SEGURANCA-MULTITENANT.md`)** |
| `src/lib/plan-catalog.ts` | 122 | Nenhuma da Fase 120 | `prisma/seed.ts`, `scripts/reconciliar-planos-p9.ts`, indiretamente `prisma/seed-e2e.ts` (catálogo de módulos conceitualmente equivalente, arquivo próprio) |
| Pipeline (gate duplo `crm`+`pipeline`) | 122 | `hasModule`/`PlanModule` (pré-existente) | `prisma/seed-e2e.ts` (precisou do ajuste de catálogo de teste, ver `01-INVENTARIO-ALTERACOES.md`) |
| Comissão configurável (`defaultCommissionPercent`) | 122 | `OrganizationSettings` (pré-existente) | Nenhuma dependência da Fase 120 |
| Arquitetura de billing (`BillingProvider`) | 122 | `Subscription`/`SubscriptionStatus` (pré-existente, não tocado por nenhuma fase) | Nenhuma — zero call site |
| Compressão de imagens (120-B) | 120 | `PROPERTY_IMAGE_COMPRESSION_ENABLED` (flag, não tocada por nenhuma fase) | Nenhuma dependência da Fase 122 |

## Dependência real encontrada nesta fase (não presumida)

A única dependência de risco real entre as duas fases era de **infraestrutura de teste**, não de produto: `tests/integration/organization-delecao.test.ts` (122) e `tests/integration/storage-cleanup.test.ts` (120) ambos usam a mesma tabela global `PlatformStorageCleanupTask` e, antes da correção desta fase, ambos faziam `deleteMany({})` sem filtro no `afterEach` — com `fileParallelism: true` (vitest.config.ts) rodando os dois arquivos em paralelo contra o mesmo banco de teste, um apagava a tarefa que o outro tinha acabado de criar. Ver `10-ESTABILIZACAO-E2E.md` e `11-REGRESSAO-COMPLETA.md` para a investigação e a correção completas.

## Nenhuma outra dependência cruzada de código encontrada

Toda a investigação de `grep` cruzando os dois conjuntos de arquivos (120: `storage-cleanup`, `orphan-inventory`, `legacy-reprocess`, `organizations/[id]/actions.ts`; 122: `prisma.ts`, `pipeline/page.tsx`, `plan-catalog.ts`, `comissao-configuracao.ts`, `billing/provider.ts`) não encontrou nenhuma outra dependência de produto entre as duas fases — elas tocam áreas do sistema genuinamente distintas (storage/R2 vs. isolamento multi-tenant/comercial), com a única superfície de contato sendo a tabela de outbox compartilhada pelos testes.
