# 12 — Testes

Todos os comandos abaixo foram de fato executados nesta sessão, nesta ordem.

## TypeScript

```
npx tsc --noEmit -p .
```
**Aprovado, sem erros** (reverificado após cada correção; um erro real de tipagem foi encontrado e corrigido no próprio teste novo de exclusão de organização — ver histórico de edição de `tests/integration/organization-delecao.test.ts`).

## ESLint

```
npm run lint
```
**Aprovado, sem avisos** (6 avisos de parâmetro não usado em `src/lib/billing/provider.ts` foram corrigidos com `eslint-disable` escopado, não suprimidos globalmente).

## Build de produção

```
npm run build
```
**Aprovado.** Todas as rotas, incluindo `/app/pipeline` (com o novo gate duplo) e `/platform/storage-cleanup` (escopo local completo da Fase 120, não publicado), presentes na lista de rotas.

## Testes unitários e de integração

```
npm run test
```
**Resultado: 201 arquivos, 3821 testes, todos aprovados.**

Detalhamento dos arquivos novos/alterados nesta fase:
- `tests/integration/tenant-scoping-fase122.test.ts` — **6/6**, novo (AUD-121-001).
- `tests/integration/organization-delecao.test.ts` — **9/9**, novo (AUD-121-004).
- `src/lib/comissao-configuracao.test.ts` — **9/9**, novo (AUD-121-006).
- `tests/integration/comissao-configuracao.test.ts` — **6/6**, novo (AUD-121-006).
- `src/lib/billing/provider.test.ts` — **7/7**, novo (AUD-121-017).
- `tests/integration/proposta-negociacao.test.ts` — **20/20**, corrigido (regressão, ver `13-REGRESSOES-CORRIGIDAS.md`).
- `src/lib/entitlements.test.ts`, `tests/integration/pipeline.test.ts`, `tests/integration/escopo-comercial.test.ts` — **126/126**, sem alteração necessária, revalidados após a mudança do Pipeline.

## Migrations — teste isolado (duas verificações independentes)

```
DATABASE_URL="...imoveis_fase122_migcheck" npx prisma migrate deploy
```
78/78 migrations (as 77 anteriores + a nova de comissão) aplicadas contra banco vazio, sem erro.

```
DATABASE_URL="...imoveis_fase122_seedcheck" npx prisma migrate deploy && npx tsx prisma/seed.ts
```
Mesmo resultado, seguido do seed completo (catálogo de módulos/planos/permissões/características/tipos de imóvel) — confirmando que o `seed.ts` refatorado (consumindo `src/lib/plan-catalog.ts`) continua funcionando de ponta a ponta contra um banco real. Ambos os bancos de verificação foram destruídos ao final.

## Playwright (E2E completo)

```
npm run test:e2e
```
**Resultado: 1496 de 1497 aprovados.**

1 falha: `tests/e2e/primeira-dobra.spec.ts:357` ("1280px: o vídeo cabe na coluna e mantém 16:9"), timeout de `page.goto` na execução conjunta — **investigada, não descartada por ter passado isolado**: reexecutada isoladamente, passou em 2,6s. É o mesmo padrão de flake de concorrência de recursos já documentado repetidamente em fases anteriores deste projeto (suíte sequencial de ~1500 testes contra um único processo `next start` compartilhado, com pressão de heap/GC acumulada ao longo da execução) — não é um teste diferente apresentando um problema novo, é a mesma causa estrutural já investigada na Fase 121 (`12-TESTES-E-QUALIDADE.md`), manifestando-se num teste diferente desta vez. Nenhuma alteração de teste foi feita para "corrigir" isto — não é um bug de produto nem de teste, é um artefato conhecido do ambiente de CI/local sob carga sequencial prolongada.

## Nenhuma suíte foi alterada para mascarar uma falha

Os únicos ajustes em arquivos de teste pré-existentes foram as 10 consultas corrigidas em `proposta-negociacao.test.ts` e os 2 ajustes de catálogo em `seed-e2e.ts` (ver `13-REGRESSOES-CORRIGIDAS.md`) — nenhuma expectativa de teste foi relaxada, nenhum `.skip` foi adicionado, nenhuma asserção foi removida.
