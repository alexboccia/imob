# 11 — Testes

Todos os comandos abaixo foram executados de fato nesta sessão.

## TypeScript / ESLint / Build

`npx tsc --noEmit -p .`, `npm run lint`, `npm run build` — **aprovados** em todos os checkpoints desta fase (antes e depois de cada alteração de código).

## Testes unitários e de integração

```
npm run test
```
**201 arquivos, 3824 testes, todos aprovados.**

Novos/alterados nesta fase:
- `tests/integration/platform-plans.test.ts` — **+2 testes** (AI2/AI3: guard de downgrade por USERS e por CRM_CLIENTS), 39/39 no arquivo.
- `tests/integration/convite-membro.test.ts` — **+1 teste** ("GAP CONHECIDO: aceitar convites além do limite..."), 20/20 no arquivo; uma tentativa inicial de teste de concorrência foi investigada, corrigida de premissa e substituída pelo teste correto (ver `03-PLANOS-E-LIMITES.md`).

## Testes E2E

```
npm run test:e2e
```
**1498 de 1499 aprovados** (1499 = 1497 da Fase 123 + 2 novos desta fase, cobertura da interface de comissão).

1 falha: `tests/e2e/pipeline.spec.ts:16` ("KPIs renderizam, card aparece na etapa certa..."), timeout/falha na execução conjunta. Reexecutada isoladamente: **passou em 5,7s**. Mesmo padrão de flake de concorrência de recursos já documentado e investigado com rigor nas Fases 120-123 (teste diferente a cada ocorrência, sempre resolvido por reexecução isolada ou por uma nova execução completa, nunca uma dependência de dado/ordem real). Nenhuma alteração de código ou de teste foi feita para mascarar isso.

## Testes por categoria pedidos pelo briefing

| Categoria | Resultado |
|---|---|
| Permissões | `platform-plans.test.ts`, `convite-membro.test.ts` — aprovados |
| Multi-tenant | Suíte das Fases 122/123 revalidada — aprovada |
| Por plano | `entitlements.test.ts`, `pipeline.test.ts` — aprovados |
| Onboarding | `jornada-ativacao-organizacao-nova.test.ts`, `aceite-piloto-comercial.test.ts` — aprovados |
| Configuração | `comissao-configuracao.test.ts` (unit+integration), E2E novo — aprovados |
| Compatibilidade Fases 120-123 | Suíte completa, incluindo outbox/R2/compressão/billing — aprovada sem regressão |

## Nenhum teste foi alterado para mascarar falha

A única correção de premissa em teste (concorrência de USERS) foi documentada explicitamente como tal em `03-PLANOS-E-LIMITES.md` — o teste inicial estava errado sobre o que provava, não o código; foi substituído por um teste que prova o comportamento real (incluindo o gap encontrado), nunca por um que escondesse o resultado.
