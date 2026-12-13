# 01 — Inventário das alterações locais

`git status --short` no início desta fase (HEAD `a570b6e`, idêntico ao final da Fase 122 — nenhum commit entre as fases):

## Arquivos alterados (modificados em relação ao HEAD)

| Arquivo | Fase de origem | Natureza |
|---|---|---|
| `.gitignore` | 120 | Ignora `/backups` |
| `prisma/schema.prisma` | 120 + 122 | `PlatformStorageCleanupTask` (120-D) + `OrganizationSettings.defaultCommissionPercent` (122) |
| `prisma/seed-e2e.ts` | 122 | Módulo `"pipeline"` adicionado ao catálogo de teste E2E |
| `prisma/seed.ts` | 122 | Refatorado para consumir `src/lib/plan-catalog.ts` |
| `scripts/reconciliar-planos-p9.ts` | 122 | Idem |
| `src/app/app/layout.tsx` | 122 | Nav do Pipeline usa módulo `"pipeline"` |
| `src/app/app/pipeline/page.tsx` | 122 | Gate duplo `crm` + `pipeline` |
| `src/app/layout.tsx` | Pré-existente (drift, fora do escopo de todas as fases) | Não tocado |
| `src/app/platform/layout.tsx` | 120 | Link de nav para `/platform/storage-cleanup` |
| `src/app/platform/organizations/[id]/actions.ts` | 120 | Criação de `PlatformStorageCleanupTask` em `deletarOrganization` |
| `src/lib/prisma.ts` | 122 | 6 modelos adicionados a `TENANT_SCOPED_MODELS` |
| `src/lib/property-image-processar.test.ts` | 120 | Caso de teste gradiente/ruído |
| `tests/integration/proposta-negociacao.test.ts` | 122 | `organizationId` explícito em 10 consultas (regressão corrigida) |
| `tests/integration/organization-delecao.test.ts` | 122 (corrigido nesta fase) | Cleanup escopado por organização, não mais tabela inteira |
| `tests/integration/storage-cleanup.test.ts` | 120 (corrigido nesta fase) | Idem |

## Arquivos novos (não rastreados)

| Arquivo/diretório | Fase de origem |
|---|---|
| `docs/comercial/planos/`, `docs/tecnico/banco/`, `docs/tecnico/imagens/fase-120-finalizacao/` | 116–120 |
| `docs/tecnico/auditorias/` | 121 |
| `docs/tecnico/fase-122-correcoes/` | 122 |
| `docs/tecnico/fase-123-consolidacao/` | 123 (esta fase) |
| `prisma/migrations/20261013011821_add_platform_storage_cleanup_task/` | 120-D |
| `prisma/migrations/20261013175310_add_organization_default_commission_percent/` | 122 |
| `public/demo-fotos/` | Pré-existente (drift) |
| `scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh` | 120 |
| `src/app/app/configuracoes/comissao-actions.ts` | 122 |
| `src/app/platform/storage-cleanup/` | 120-D/E |
| `src/lib/billing/` | 122 |
| `src/lib/comissao-configuracao.ts` (+`.test.ts`) | 122 |
| `src/lib/legacy-reprocess.ts` (+`.test.ts`) | 120-E |
| `src/lib/orphan-inventory.ts` (+`.test.ts`) | 120-E |
| `src/lib/plan-catalog.ts` | 122 |
| `src/lib/storage-cleanup.ts` | 120-D |
| `tests/integration/comissao-configuracao.test.ts` | 122 |
| `tests/integration/legacy-e-orfaos.test.ts` | 120-E |
| `tests/integration/tenant-scoping-fase122.test.ts` | 122 |

## Classificação por tipo de mudança

- **Schema/migrations**: 2 migrations pendentes (120-D, 122-comissão), ambas aditivas.
- **APIs e permissões**: `pipeline/page.tsx` (gate duplo), `deletarOrganization` (criação de outbox task), `comissao-actions.ts` (nova Server Action, `PAPEIS_GESTAO_CONFIGURACOES`).
- **Testes**: 9 arquivos novos de teste de integração/unitário; 2 arquivos de teste pré-existentes corrigidos nesta fase (ver `11-REGRESSAO-COMPLETA.md`).
- **Documentação**: 5 árvores de documentação acumuladas (116–123).

## Drift preexistente — preservado, não tocado

`src/app/layout.tsx` e `public/demo-fotos/` seguem exatamente como estavam antes da Fase 116 — nenhuma fase, incluindo esta, os alterou. Confirmado por `git diff src/app/layout.tsx` não aparecer em nenhum commit desta sessão.

## Comandos destrutivos — nenhum executado

Nenhum `git reset --hard`, `git clean` destrutivo, ou descarte de alteração local foi executado nesta fase.
