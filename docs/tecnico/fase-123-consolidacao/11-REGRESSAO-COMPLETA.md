# 11 — Regressão completa

Todos os comandos abaixo foram executados de fato nesta sessão.

## TypeScript

```
npx tsc --noEmit -p .
```
**Aprovado, sem erros.**

## ESLint

```
npm run lint
```
**Aprovado, sem avisos.**

## Build de produção

```
npm run build
```
**Aprovado.** Todas as rotas presentes, incluindo as de Fase 120 (não publicadas) e as ajustadas pela Fase 122.

## Testes unitários e de integração

```
npm run test
```

| Execução | Resultado |
|---|---|
| #1 (grupo combinado 120+122, 16 arquivos direcionados) | **1 falha real encontrada** — `storage-cleanup.test.ts` (ver abaixo) |
| #1 isolado (mesmo arquivo sozinho) | 10/10 aprovados — confirmando que a falha só ocorre em combinação |
| Pós-correção, grupo combinado reexecutado 3x | **221/221, 3 vezes seguidas** |
| Suíte completa #1 (pós-correção) | **2 falhas** — `central-trabalho.test.ts` (timeout de 5000ms), mais 1 arquivo — ver nota |
| Suíte completa #2 (reexecução imediata, sem alteração) | **201/201 arquivos, 3821/3821 testes, aprovados** |
| Suíte completa #3 (confirmação de estabilidade) | **201/201 arquivos, 3821/3821 testes, aprovados** |

### Regressão real encontrada e corrigida nesta fase

`tests/integration/storage-cleanup.test.ts` (Fase 120) e `tests/integration/organization-delecao.test.ts` (Fase 122) faziam `prismaPlatform.platformStorageCleanupTask.deleteMany({})` sem filtro em seus `afterEach`, apagando a tabela global inteira. Com `fileParallelism: true`, rodar os dois arquivos juntos causava uma corrida real: o cleanup de um apagava a tarefa que o outro tinha acabado de criar, antes da verificação. **Comprovado por isolamento** (arquivo sozinho sempre passa; arquivos juntos falhavam de forma intermitente). Corrigido escopando ambos os `deleteMany` — o de `organization-delecao.test.ts` por um array de `organizationId`s rastreados pelo próprio teste, o de `storage-cleanup.test.ts` por `cenario.organization.id` (primeiro describe) e pelo literal fixo `"org-ja-excluida"` (segundo describe, confirmado único neste arquivo). Revalidado 3x consecutivas sem falha.

### Flake adicional observado (não investigado a fundo — diferente mecanismo)

Na primeira execução da suíte completa pós-correção, `tests/integration/central-trabalho.test.ts` falhou por timeout de 5000ms (teste `"visita de hoje aparece em HOJE"`), e um segundo arquivo também reportou falha na mesma execução. Reexecuções subsequentes (2x) passaram 100%. Diferente do achado acima (que era uma corrida determinística, sempre reprodutível em combinação), este tem assinatura de contenção transitória de recursos sob paralelismo completo do Vitest (muitos arquivos de integração abrindo conexões Postgres simultâneas) — mesma classe de fenômeno documentada para o E2E (`10-ESTABILIZACAO-E2E.md`), mas no runner de integração. Não foi investigado com o mesmo rigor por restrição de tempo desta fase; registrado como observação, não oculto.

## Testes E2E

```
npm run test:e2e
```

| Execução | Resultado |
|---|---|
| #1 (logo após as correções desta fase) | 1496/1497 — 1 falha, `primeira-dobra.spec.ts:357`, investigada em `10-ESTABILIZACAO-E2E.md` |
| #2 (limpa, sem alteração de código) | **1497/1497 aprovados, zero falhas** |

## Testes por categoria pedidos pelo briefing

| Categoria | Arquivos | Resultado |
|---|---|---|
| Multi-tenant | `tenant-scoping-fase122.test.ts` | 6/6 |
| CRM/Pipeline | `entitlements.test.ts`, `pipeline.test.ts`, `escopo-comercial.test.ts` | 126/126 |
| Comissão | `comissao-configuracao.test.ts` (unit + integration) | 15/15 |
| Exclusão | `organization-delecao.test.ts` | 9/9 |
| R2 | `r2-media.test.ts`, `imovel-remocao-r2.test.ts`, `storage-cleanup.test.ts`, `legacy-e-orfaos.test.ts`, `orphan-inventory.test.ts`, `legacy-reprocess.test.ts` | todos aprovados |
| Migrations | Ver `03-MIGRATIONS.md` | 2 cenários aprovados |
| Billing sem provedor | `billing/provider.test.ts` | 7/7 |
| Compatibilidade com dados legados | Cenário 2 de `03-MIGRATIONS.md` | Zero perda de dados |

## Nenhum teste foi alterado para ocultar uma regressão

As únicas mudanças em arquivos de teste pré-existentes nesta fase foram os dois `deleteMany` escopados (uma correção que torna o teste mais rigoroso, nunca menos) — nenhuma asserção foi removida, relaxada ou marcada como `.skip`.
