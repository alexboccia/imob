# 06 — Inventário do repositório

## Estado Git (confirmado no início desta fase)

- HEAD: `a570b6e` (confirmado — idêntico ao informado).
- Nenhum commit, push ou deploy realizado por nenhuma fase desde então.

## Arquivos alterados (modificados em relação ao HEAD)

`.gitignore`, `prisma/schema.prisma`, `prisma/seed-e2e.ts`, `prisma/seed.ts`, `scripts/reconciliar-planos-p9.ts`, `src/app/app/configuracoes/page.tsx`, `src/app/app/layout.tsx`, `src/app/app/pipeline/page.tsx`, `src/app/platform/layout.tsx`, `src/app/platform/organizations/[id]/actions.ts`, `src/lib/prisma.ts`, `src/lib/property-image-processar.test.ts`, `tests/e2e/configuracoes.spec.ts`, `tests/integration/convite-membro.test.ts`, `tests/integration/platform-plans.test.ts`, `tests/integration/proposta-negociacao.test.ts`.

`src/app/layout.tsx` está na lista de modificados, mas é **drift pré-existente, anterior a todas as fases desta sessão** — confirmado não tocado por nenhuma fase (120-125).

## Arquivos/diretórios não rastreados

- Documentação: `docs/comercial/planos/`, `docs/tecnico/auditorias/`, `docs/tecnico/banco/`, `docs/tecnico/fase-122-correcoes/`, `docs/tecnico/fase-123-consolidacao/`, `docs/tecnico/fase-124-comercializacao/`, `docs/tecnico/fase-125-homologacao-operacional/` (esta), `docs/tecnico/imagens/fase-120-finalizacao/`.
- Migrations pendentes: `prisma/migrations/20261013011821_add_platform_storage_cleanup_task/`, `prisma/migrations/20261013175310_add_organization_default_commission_percent/`.
- Scripts operacionais: `scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`.
- Código de produto: `src/app/app/configuracoes/comissao-actions.ts`, `src/app/platform/storage-cleanup/`, `src/components/admin/ComissaoConfiguracaoForm.tsx`, `src/lib/billing/`, `src/lib/comissao-configuracao.ts`(+test), `src/lib/legacy-reprocess.ts`(+test), `src/lib/orphan-inventory.ts`(+test), `src/lib/plan-catalog.ts`, `src/lib/storage-cleanup.ts`.
- Testes: `tests/integration/comissao-configuracao.test.ts`, `tests/integration/legacy-e-orfaos.test.ts`, `tests/integration/organization-delecao.test.ts`, `tests/integration/storage-cleanup.test.ts`, `tests/integration/tenant-scoping-fase122.test.ts`.
- `public/demo-fotos/` — drift pré-existente, não tocado.

## Migrations pendentes (reconfirmado)

2 migrations não aplicadas em produção: `20261013011821_add_platform_storage_cleanup_task` (Fase 120-D) e `20261013175310_add_organization_default_commission_percent` (Fase 122). Ambas puramente aditivas (ver `11-MIGRATIONS.md`).

## Scripts operacionais inventariados

| Script | Propósito | Testado nesta fase |
|---|---|---|
| `scripts/migrate-deploy.ts` | Wrapper de `prisma migrate deploy` usado pelo Job de pre-deploy real | Sim — ver `11-MIGRATIONS.md`, Cenário C |
| `scripts/backup-postgres.sh` | Backup lógico (pg_dump) com integridade/hash/log | Sim — ver `08-BACKUP-NEON.md` |
| `scripts/restore-postgres-test.sh` | Restauração de teste com guardas anti-produção | Sim — ver `09-RESTAURACAO.md` |
| `scripts/reconciliar-planos-p9.ts` | Reconciliação one-time de planos (Fase 122, refatorado para fonte única) | Revalidado na Fase 123/124 |
| `scripts/e2e-preparar.ts` | Build + seed antes da suíte E2E | Usado nesta fase |
| `scripts/prepare-test-db.ts` | Migrations + preparo do banco de teste | Usado nesta fase |

## Variáveis de ambiente (inventário completo)

Ver `10-CREDENCIAIS.md` para a lista completa com classificação de criticidade.

## Preservação confirmada

`src/app/layout.tsx` e `public/demo-fotos/` — confirmados intocados por `git diff` nesta fase. Trabalho das Fases 120, 122, 123 e 124 — confirmado presente e sem reversão.

## Nenhuma limpeza destrutiva executada

Nenhum `git reset --hard`, `git clean`, ou descarte de alteração local foi executado nesta fase.
