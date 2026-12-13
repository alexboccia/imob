# 07 — Testes e evidências

Todos os comandos abaixo foram de fato executados nesta sessão.

## TypeScript

```
npx tsc --noEmit -p .
```
**Aprovado, sem erros**, reverificado após cada correção.

## ESLint

```
npm run lint
```
**Aprovado, sem avisos.**

## Build de produção

```
npm run build
```
**Aprovado.** `/platform/storage-cleanup` presente na lista de rotas (esperado — escopo local completo, incluindo 120-D/E, que não são publicadas nesta fase).

## Testes unitários e de integração

```
npm run test
```
**Resultado: 196 arquivos, 3784 testes, todos aprovados.**

Detalhamento dos arquivos tocados/corrigidos nesta fase:
- `tests/integration/storage-cleanup.test.ts` — **10/10** (9 pré-existentes + 1 novo: recuperação de falha por trava expirada).
- `tests/integration/legacy-e-orfaos.test.ts` — **6/6** (5 pré-existentes + 1 novo: materiais de apresentação cruzados no inventário de órfãos).
- `src/lib/orphan-inventory.test.ts` — **8/8** (7 pré-existentes + 1 novo: soma de tamanho por confiança).
- `src/lib/property-image-processar.test.ts` — **13/13** (12 pré-existentes + 1 novo: conteúdo com gradiente/ruído, substituindo a tentativa inicial com xadrez perfeito, descartada por ser um caso adversarial de compressão — ver achado abaixo).
- `src/lib/property-image-limits.test.ts` — **3/3**, sem alteração (gate de compressão).

## Playwright (E2E completo)

```
npm run test:e2e
```
Em execução no momento do fechamento deste relatório — resultado real registrado em `00-RESUMO-EXECUTIVO.md`, nunca declarado antes de a execução de fato terminar.

## Achado real durante a escrita de testes desta fase (não um bug de produto — um erro de premissa no teste)

Uma primeira tentativa de teste de "conteúdo com detalhe" para a compressão usou um padrão de xadrez perfeitamente periódico. O teste falhou: a saída WebP (qualidade 82) ficou **maior** que a entrada JPEG (qualidade 100), o oposto do esperado. Investigado antes de simplesmente ajustar o número esperado: um xadrez perfeito é um caso adversarial conhecido para compressão por blocos — a periodicidade exata favorece desproporcionalmente certos codecs/configurações, sem representar textura real de fotografia. Corrigido substituindo por uma imagem sintética de gradiente+ruído pseudoaleatório, que não tem essa patologia — o teste passou normalmente depois disso, com uma asserção que reflete comportamento real (redução de tamanho), não uma expectativa não verificada.

## Migration — teste isolado

```
DATABASE_URL="postgresql://imoveis:imoveis@localhost:5432/imoveis_migracao_limpa_120d" npx prisma migrate deploy
```
76/76 migrations aplicadas contra banco vazio, sem erro. Estrutura da tabela nova confirmada via `\d platform_storage_cleanup_tasks`. Banco de teste removido ao final.

## Backup e restauração

Ver `05-BACKUP-E-RECUPERACAO.md` para o detalhamento completo — dump real (189.810 bytes, SHA-256 confirmado, verificado com `pg_restore --list`), restauração real em banco descartável, comparação automática de 53/53 tabelas — tudo contra o Postgres local, nunca produção.
