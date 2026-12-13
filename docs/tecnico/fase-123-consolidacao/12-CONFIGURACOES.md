# 12 — Revisão de configuração

## Variáveis de ambiente

- `PROPERTY_IMAGE_COMPRESSION_ENABLED`, `LEGACY_REPROCESS_ENABLED` — ausentes de `.env.example` e `.env.test`, confirmando que ambas as flags permanecem desativadas por padrão (comparação estrita `=== "true"` em ambas). Nenhuma alteração necessária.
- Nenhuma variável nova foi exigida pela Fase 122: a infraestrutura de comissão (`defaultCommissionPercent`) e a arquitetura de billing (`BillingProvider`) não dependem de nenhum segredo ou configuração de ambiente — são puramente schema/código.
- `.env.example` continua com 26 variáveis documentadas, nenhuma removida, nenhuma adicionada.

## Feature flags

| Flag | Estado | Confirmado por |
|---|---|---|
| `PROPERTY_IMAGE_COMPRESSION_ENABLED` | Desativada (ausente) | `grep` em `.env.example`/`.env.test` |
| `LEGACY_REPROCESS_ENABLED` | Desativada (ausente) | Idem |

## Configurações Prisma

`prisma.config.ts` inalterado. `src/lib/prisma.ts` ganhou 6 entradas na lista `TENANT_SCOPED_MODELS` — única alteração de configuração do client Prisma nesta fase, já homologada (ver `04-SEGURANCA-MULTITENANT.md`).

## Configurações de módulos e limites de planos

Consolidadas em `src/lib/plan-catalog.ts` (Fase 122) — nenhuma alteração nesta fase. Nenhuma dependência de variável de ambiente ausente: os valores são literais TypeScript, carregados independentemente do ambiente.

## Dependências de runtime

Nenhuma dependência nova instalada (`package.json` não foi tocado por nenhuma fase desta sessão). `src/lib/billing/provider.ts` não importa nenhum SDK externo.

## Configurações de build

`npm run build` aprovado sem alteração de `next.config.ts` ou de nenhuma variável de build.

## Scripts de migration e backup

- `scripts/migrate-deploy.ts` (Fase 120) — inalterado, continua só executando `prisma migrate deploy`.
- `scripts/backup-postgres.sh`/`restore-postgres-test.sh` (Fase 120) — inalterados, continuam exigindo confirmação explícita e nunca usando a credencial exposta.
- `scripts/reconciliar-planos-p9.ts` — refatorado na Fase 122 para consumir `plan-catalog.ts`; revalidado nesta fase (ver `03-MIGRATIONS.md`, onde o seed completo que exercita a mesma fonte de dados foi executado com sucesso).

## Nenhuma dependência de ambiente exclusivo de desenvolvimento

Toda a suíte (unitária, integração, E2E) roda contra `.env.test`, nunca contra configuração de desenvolvedor específica — confirmado pela execução limpa em bancos descartáveis nesta fase.

## Segredos — nenhum alterado, nenhum usado

Nenhuma credencial foi modificada. A credencial Neon exposta não foi usada em nenhuma verificação desta fase — todas as validações de migration/seed/backup foram feitas contra Postgres local ou bancos descartáveis.
