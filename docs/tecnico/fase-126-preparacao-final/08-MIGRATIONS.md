# 08 — Migrations

## Migrations pendentes (agora 3, não mais 2)

1. `20261013011821_add_platform_storage_cleanup_task` (Fase 120-D).
2. `20261013175310_add_organization_default_commission_percent` (Fase 122).
3. `20261014031758_add_organization_is_demo` (Fase 126 — preparação da Imobiliária Demo).

Todas puramente aditivas: `CREATE TYPE`/`CREATE TABLE`/`CREATE INDEX` (1), `ALTER TABLE ADD COLUMN` nullable (2), `ALTER TABLE ADD COLUMN ... NOT NULL DEFAULT false` (3 — `NOT NULL` com `DEFAULT` explícito nunca falha contra linhas existentes, Postgres preenche o default em todas elas).

## Cenário A — banco novo

Banco descartável, `prisma migrate deploy` do zero. **78/78 aplicadas sem erro.**

## Cenário B — banco existente com dados representativos

Linha de organização e de `organization_settings` inseridas via SQL direto (contra as 75 migrations-base, sem a Prisma Client atual — necessário porque o client já gerado espera a coluna `isDemo`, que não existe nesse ponto). Snapshot antes: 1 organização, 1 configuração, 68 plan_modules. Aplicadas as 3 pendentes. **Snapshot depois: idêntico.** `isDemo` da linha pré-existente é `false` (default aplicado, não um backfill arbitrário); `defaultCommissionPercent` continua `NULL`; `platform_storage_cleanup_tasks` continua inexistente para essa linha.

## Cenário C — simulação da sequência real de publicação

Mesma preparação do Cenário B, migrations pendentes aplicadas via `npx tsx scripts/migrate-deploy.ts` (o wrapper real do Job de pre-deploy). **Resultado idêntico**, com a saída de sucesso real do script: `"[migrate-deploy] Migrations aplicadas... Release pode prosseguir."`

## Ausência de backfill indevido

Confirmado explicitamente: `isDemo` novo nunca virou `true` em nenhuma linha pré-existente — o `DEFAULT false` do Postgres é aplicado a todas, e só a linha do seed-demo (que não existia nos bancos de teste desta fase) ganha `true`, por escrita explícita do script, nunca por migration.

## Compatibilidade com Prisma Client

`npx prisma generate` + suíte completa (3827 testes) exercitam o client contra o schema atualizado sem erro.

## Nenhuma migration aplicada em produção

Confirmado — todos os cenários rodaram contra bancos locais descartáveis, removidos ao final.
