# 03 — Integração das migrations

## Migrations pendentes auditadas

1. `20261013011821_add_platform_storage_cleanup_task` (Fase 120-D) — `CREATE TYPE` ×2, `CREATE TABLE platform_storage_cleanup_tasks`, `CREATE INDEX` ×3 (incluindo unique em `idempotencyKey`).
2. `20261013175310_add_organization_default_commission_percent` (Fase 122) — `ALTER TABLE organization_settings ADD COLUMN "defaultCommissionPercent" DECIMAL(5,2)`.

**Ordem de execução**: a numeração por timestamp as coloca nessa ordem (120-D antes de comissão) — confirmado que não há dependência entre elas (tabelas/colunas completamente distintas), então a ordem não afeta o resultado.

**Compatibilidade entre migrations**: nenhum conflito de nome de tabela/coluna/tipo/índice encontrado entre as duas, nem com nenhuma das 75 migrations anteriores.

## Cenário 1 — banco novo

Banco Postgres descartável criado do zero (`imoveis_f123_cenario1`), `prisma migrate deploy` executado contra ele.

**Resultado: 77/77 migrations aplicadas sem erro.** Seed completo (`prisma/seed.ts`, já refatorado para `plan-catalog.ts`) executado com sucesso na sequência, confirmando compatibilidade com o Prisma Client gerado.

## Cenário 2 — banco existente, com dados representativos

Processo (não presumido — executado passo a passo):

1. Copiadas as 75 migrations anteriores às duas pendentes para um diretório de migrations separado (`migrations-baseline`), com um `prisma.config` temporário apontando para ele.
2. Banco descartável novo (`imoveis_f123_cenario2`) recebeu só essas 75 migrations via `prisma migrate deploy --config`.
3. `prisma/seed.ts` executado contra ele — criou organização, plano, módulos, usuário real.
4. Inserida manualmente uma linha representativa em `organization_settings` (telefone preenchido), simulando uma imobiliária já configurada antes das migrations pendentes existirem.
5. **Snapshot do estado pré-migration** capturado por contagem de linhas em 7 tabelas (`organizations`, `organization_settings`, `plans`, `modules`, `plan_modules`, `users`, `organization_members`).
6. `prisma migrate deploy` (configuração real, sem o config temporário) executado contra o mesmo banco — aplicou exatamente as 2 migrations pendentes.
7. **Snapshot pós-migration** recapturado e comparado.

### Resultado

| Verificação | Resultado |
|---|---|
| Contagem de linhas nas 7 tabelas, antes vs. depois | **Idêntica em todas** — zero perda de dados |
| Telefone da linha `organization_settings` pré-existente | Preservado exatamente (`5511999990000`) |
| `organization_settings.defaultCommissionPercent` na linha pré-existente | `NULL` — confirmando ausência de backfill inesperado |
| `platform_storage_cleanup_tasks` | Tabela criada, vazia (0 linhas) — nenhum backfill necessário, estrutura confirmada por `\d` (chave única em `idempotencyKey`, índices em `[status, eligibleAt]` e `[organizationId]`, defaults corretos: `status` PENDENTE, `type` ORGANIZATION_DELETED, `attempts` 0) |

**Nenhuma perda de dados, nenhuma migration destrutiva, nenhuma reinterpretação de linha existente.**

## Integridade referencial, índices e constraints

Confirmados via `\d` direto no Postgres (não apenas lidos do SQL da migration): chave única de `idempotencyKey`, dois índices compostos/simples em `platform_storage_cleanup_tasks`, e a nova coluna `defaultCommissionPercent` sem nenhuma constraint que pudesse falhar contra dados existentes (nullable, sem FK, sem check).

## Compatibilidade com Prisma Client

`npx prisma generate` executado após a edição do schema; `npx tsc --noEmit` aprovado; toda a suíte de testes (3821 testes) exercita o client gerado contra o schema atualizado sem erro de tipo ou de runtime.

## Bancos descartáveis — todos removidos

`imoveis_f123_cenario1`, `imoveis_f123_cenario2` e o diretório/config temporários de migrations foram destruídos ao final desta verificação. Nenhuma migration foi aplicada contra o Neon de produção nem contra qualquer banco que não fosse explicitamente descartável.
