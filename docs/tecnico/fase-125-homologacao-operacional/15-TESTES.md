# 15 — Testes completos

Todos os comandos abaixo foram executados de fato nesta sessão.

## TypeScript / ESLint / Build

`npx tsc --noEmit -p .`, `npm run lint`, `npm run build` — **aprovados** no início desta fase (baseline) e revalidados após a simulação de publicação (rebuild final).

## Testes unitários e de integração

```
npm run test
```
**201 arquivos, 3824 testes, todos aprovados** — rodado 2 vezes nesta fase (baseline no início, confirmação no final), ambas limpas.

## Testes E2E

```
npm run test:e2e
```
**1499/1499 aprovados, zero falhas.** Execução completa, sem nenhuma intermitência desta vez — diferente das execuções anteriores (Fases 120/122/124, cada uma com exatamente 1 falha isolada, sempre em teste diferente, sempre resolvida por reexecução). Este resultado **reforça** o diagnóstico já registrado (contenção transitória de recursos do ambiente local, não uma dependência de dado/ordem real): a mesma suíte, no mesmo código, produziu 0 falhas desta vez — consistente com causa ambiental intermitente, não com um bug determinístico.

## Testes de migrations

3 cenários (A/B/C) — ver `11-MIGRATIONS.md`. Todos aprovados, incluindo a simulação da sequência real de publicação via `scripts/migrate-deploy.ts`.

## Testes de backup e restauração isolados

Ver `08-BACKUP-NEON.md`/`09-RESTAURACAO.md` — dump real de 5.181.373 bytes, hash SHA-256 verificado, restauração com 53/53 tabelas idênticas, `npx prisma migrate status` confirmando o schema.

## Testes de outbox

Incluídos na suíte de integração (`storage-cleanup.test.ts`, 10 testes; `organization-delecao.test.ts`, 9 testes) — todos aprovados, sem a corrida de isolamento encontrada na Fase 123 (já corrigida e revalidada).

## Testes de permissões

`platform-plans.test.ts` (39 testes, incluindo os 2 novos de guard de downgrade), `convite-membro.test.ts` (20 testes) — aprovados.

## Testes de planos

Ver acima — guard de downgrade agora provado para PROPERTIES, USERS e CRM_CLIENTS.

## Testes de billing sem integração externa

`billing/provider.test.ts` (7 testes) — aprovados, confirmando que o provedor "não configurado" lança em todo método (nunca simula sucesso).

## Nenhuma falha mascarada

Nenhum retry indiscriminado foi usado. A única falha intermitente observada em fases anteriores (não nesta execução) está documentada com evidência, causa provável, frequência e impacto em `docs/tecnico/fase-124-comercializacao/11-TESTES.md` e nos documentos equivalentes das Fases 120/123 — não foi reintroduzida nem contornada nesta fase.
