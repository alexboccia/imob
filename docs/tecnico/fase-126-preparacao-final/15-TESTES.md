# 15 — Testes completos

Todos os comandos abaixo foram executados de fato nesta sessão.

## TypeScript / ESLint / Build

`npx tsc --noEmit -p .`, `npm run lint`, `npm run build` — **aprovados**, revalidados após todas as correções desta fase (limite de usuários, consolidação do STARTER, preparação da demo).

## Testes unitários e de integração

```
npm run test
```
**202 arquivos, 3827 testes, todos aprovados** (3824 da Fase 125 + 3 novos: `organizacao-demo-email.test.ts`). O teste "GAP CONHECIDO" (que documentava o bug de limite de usuários) foi substituído por um teste que prova a correção — nunca removido, só atualizado para refletir o comportamento corrigido.

## Testes E2E

```
npm run test:e2e
```
**1499/1499 aprovados, zero falhas.** Segunda execução consecutiva (entre Fases 125 e 126) sem nenhuma intermitência — reforça ainda mais o diagnóstico de que o flake ocasional observado em fases anteriores é ambiental, não um bug de código.

## Testes de migrations

3 cenários (A/B/C), agora com 3 migrations pendentes (a nova `add_organization_is_demo` incluída) — todos aprovados, zero perda de dados. Ver `08-MIGRATIONS.md`.

## Testes de segurança e multi-tenant

Suíte combinada revalidada (`tenant-scoping-fase122.test.ts`, `organization-delecao.test.ts`, `storage-cleanup.test.ts`, `legacy-e-orfaos.test.ts`) — todos aprovados, sem a corrida de isolamento já corrigida na Fase 123.

## Testes de CRM/Pipeline, planos, comissões, billing, R2, outbox, onboarding

Todos revalidados via `npm run test` completo — nenhuma regressão.

## Testes novos desta fase

| Arquivo | Testes | O que prova |
|---|---:|---|
| `tests/integration/convite-membro.test.ts` (atualizado) | 20 (1 substituído) | Limite de usuários bloqueia a aceitação; token recusado permanece válido; retry funciona após liberar vaga |
| `tests/integration/bootstrap-starter-p9.test.ts` (revalidado) | 9 | Valores do STARTER inalterados após consolidação na fonte única |
| `tests/integration/organizacao-demo-email.test.ts` (novo) | 3 | Organização comum envia e-mail normalmente; organização demo nunca envia; `isDemo` nasce `false` |

## Nenhuma falha mascarada

Nenhum retry indiscriminado foi usado. Nenhum teste foi alterado para ocultar uma regressão — as únicas mudanças em testes pré-existentes corrigem a premissa de um teste (de "documenta o bug" para "prova a correção"), nunca relaxam uma asserção.
