# 11 — Migrations pendentes

## Migrations auditadas

1. `20261013011821_add_platform_storage_cleanup_task` — `CREATE TYPE` ×2, `CREATE TABLE platform_storage_cleanup_tasks`, `CREATE INDEX` ×3.
2. `20261013175310_add_organization_default_commission_percent` — `ALTER TABLE organization_settings ADD COLUMN "defaultCommissionPercent" DECIMAL(5,2)`.

Ordem: a numeração por timestamp já as ordena corretamente; confirmado que não há dependência entre elas. Compatibilidade com as 75 migrations anteriores: confirmada nos 3 cenários abaixo.

## Cenário A — banco novo

Banco descartável (`imoveis_f125_a`), `prisma migrate deploy` do zero. **Resultado: 77/77 aplicadas sem erro.**

## Cenário B — banco existente com dados representativos

Banco descartável com as 75 migrations anteriores aplicadas primeiro (config temporário apontando para um diretório com só essas 75), seed completo, inserção manual de uma linha `organization_settings` pré-existente (telefone preenchido). Snapshot antes: 1 organização, 1 configuração, 4 planos, 68 plan_modules, 1 usuário. `prisma migrate deploy` (config real) aplicou as 2 pendentes. **Snapshot depois: idêntico** em todas as contagens; `defaultCommissionPercent` da linha pré-existente é `NULL` (sem backfill); `platform_storage_cleanup_tasks` criada vazia.

## Cenário C — simulação da sequência real de publicação

Mesma preparação do Cenário B, mas as 2 migrations pendentes foram aplicadas via `npx tsx scripts/migrate-deploy.ts` — **o mesmo wrapper que o Job de pre-deploy real da DigitalOcean executa**, não o CLI do Prisma direto. **Resultado idêntico ao Cenário B** (zero perda de dados, mesmas contagens), com a vantagem de confirmar que o próprio script de produção se comporta corretamente: saída final `"[migrate-deploy] Migrations aplicadas (ou já estava tudo em dia). Release pode prosseguir."`, código de saída 0. Reexecutado uma segunda vez imediatamente depois: `"No pending migrations to apply."`, mesmo código de saída 0 — confirma idempotência real do wrapper usado em produção, não apenas do `prisma migrate deploy` isoladamente.

## Integridade referencial, índices, constraints

Confirmados via `\d` direto no Postgres em execuções anteriores (Fase 123) e reconfirmados nesta fase pela ausência de qualquer erro durante os 3 cenários — nenhuma FK, índice ou constraint falhou contra dados pré-existentes.

## Compatibilidade com Prisma Client

`npx prisma generate` + suíte completa de testes (3824 testes) exercitam o client gerado contra o schema atual sem erro.

## Nenhuma migration foi aplicada em produção

Confirmado — todos os 3 cenários rodaram exclusivamente contra bancos Postgres locais descartáveis, removidos ao final (`DROP DATABASE imoveis_f125_a/b/c`).
