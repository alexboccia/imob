# 13 — Migrations

## Lista

1. `20261220024155_fase_145_validacao_imoveis` — enums, 4 colunas em
   `OrganizationSettings`, models `PropertyValidationBatch`/
   `PropertyValidationRequest`.
2. `20261220033007_fase_145_d_enabled_at` — coluna
   `OrganizationSettings.propertyValidationEnabledAt`.

Ambas só `CREATE TYPE`/`CREATE TABLE`/`ADD COLUMN ... DEFAULT` —
conferido lendo o SQL gerado antes de aplicar, nenhum `DROP`, nenhum
backfill, nenhuma coluna `NOT NULL` sem default.

## Validação em banco novo

`npx prisma migrate dev` contra o banco de desenvolvimento local
(`imoveis`) — aplicou sem erro, 81→83 migrations.

## Validação em banco existente com dados representativos

`npx prisma migrate deploy` contra o banco de teste (`imoveis_test`,
usado pela suíte de integração/e2e, com dezenas de organizações/
imóveis/pessoas seedados) — aplicou sem erro, sem alterar nenhuma linha
existente.

## Compatibilidade com isolamento multi-tenant

Os dois models novos entram corretamente em (ou ficam deliberadamente
fora de) `TENANT_SCOPED_MODELS` — ver `11-SEGURANCA-MULTI-TENANT.md`.

## Produção

**Não aplicada.** Ver `15-PLANO-DE-PUBLICACAO.md` para o motivo
operacional (deploy travado desde a Fase 144) e o plano de aplicação
quando o deploy for retomado.
