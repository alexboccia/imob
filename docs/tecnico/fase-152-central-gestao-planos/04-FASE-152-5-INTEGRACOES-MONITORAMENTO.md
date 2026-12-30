# Fase 152.5 — Integrações e monitoramento

## Achado crítico confirmado e decisão do Super Admin

Antes de implementar a integração com a página pública de preços
(seção 13 do brief), comparei o conteúdo estático de
`src/app/institucional/planos/page.tsx` com o catálogo real do
Platform Admin (confirmado na Fase 152.1). São **completamente
diferentes**:

| | Página pública (estática) | Catálogo interno (Platform Admin) |
|---|---|---|
| Nomes | Essencial, Profissional, Avançado, Expansão | Starter, Básico, Pro, Premium |
| Preços | R$ 74,90 / 149,90 / 224,90 / 299,90 | R$ 0 (trial) / 99 / 249 / 499 |
| CRM | "clientes ilimitados" em todos | Limitado por plano (100/500/5.000/ilimitado) |

Reportei essa divergência ao Super Admin antes de tocar em qualquer um
dos dois lados. **Resposta: é intencional** — são duas vitrines
comerciais separadas de propósito, não um bug nem um desalinhamento a
corrigir. Por isso:

- Nenhum preço, nome ou limite foi alterado em nenhum dos dois lugares.
- A página pública **continua estática**, deliberadamente — não foi
  convertida pra ler o catálogo do Platform Admin nesta fase. Fazer
  essa conversão exigiria decidir qual das duas vitrines é a "fonte da
  verdade" pra exibição pública, decisão que é do negócio, não técnica,
  e que o Super Admin não pediu para tomar agora.
- Documentado aqui para que uma fase futura, se algum dia precisar
  integrar as duas, comece sabendo que a diferença é intencional, não
  um dado a reconciliar.

## O que foi implementado: monitoramento de utilização

Nova rota `/platform/plans/monitoramento`, linkada a partir da listagem
principal de Planos. Integra a Central de Planos à Central de
Organizações (Fase 151) **reaproveitando integralmente** os limiares
de `corUtilizacao`/`calcularPercentualUtilizacao` (Fase 151.3) — nenhum
segundo cálculo de "perto do limite".

- **`src/lib/platform/monitoramento-utilizacao.ts`** (novo):
  `buscarMonitoramentoUtilizacao()` — uma única consulta batched sobre
  todas as organizações reais (não Demo, ativas), com `_count`
  (membros/imóveis) e `limitOverrides` já incluídos na mesma query.
  Classifica cada organização pelo PIOR percentual entre
  imóveis/usuários (reaproveitando `limiteEfetivoDoCatalogo`,
  `entitlements.ts`), agrupa em 3 listas (perto/quase/no limite ou
  acima), identifica oportunidades de upgrade (organizações em
  laranja/vermelho num plano que não é o de maior nível comercial) e o
  recurso com maior utilização média na plataforma inteira.
- **Armazenamento**: não incluído no monitoramento — mesma conclusão
  já documentada 2 vezes (Fases 151.3 e 152.2): não existe métrica
  confiável de bytes por organização, e variar o R2 a cada carregamento
  violaria a restrição de performance do brief.

## Integração com a Central Financeira (seção 12) — já consistente

Confirmado por leitura cruzada de todas as subfases anteriores: toda
métrica financeira em Planos (MRR/ARR por plano, assinaturas
comerciais, histórico de preço) reaproveita diretamente
`buscarIndicadoresFinanceiros`/`FILTRO_ORGANIZACAO_REAL`
(`billing/dashboard-financeiro.ts`, Fase 150) — nunca um segundo
cálculo. Nenhuma inconsistência encontrada; nada precisou ser corrigido
nesta subfase.

## Segurança e performance

- `requirePlatformOperator()` — mesma porta de entrada de toda página
  do Platform Admin.
- 2 consultas no total (`Plan.findMany` + `Organization.findMany` com
  relações aninhadas) — nunca uma consulta por organização nem uma
  varredura do R2.
- Nenhuma escrita — monitoramento é 100% leitura.

## Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- `tests/integration/platform-monitoramento-utilizacao.test.ts` (novo,
  3 testes, isolados por `planId`/`organizationId` próprios):
  - KA) organização a 90% de um limite aparece em "quase no limite",
    nunca em "perto do limite" (confirma o limiar exato de 90%).
  - KB) organização Demo nunca aparece em nenhuma lista, mesmo acima
    do limite.
  - KC) organização com override de limite ilimitado para uma feature
    nunca aparece como "no limite ou acima" daquela feature.
- Suíte completa: **4239/4239 testes passando** (3 novos).
- `next build`: concluído sem erros.

## Limitações e pendências

- Página pública de preços permanece estática — decisão deliberada do
  Super Admin, não uma pendência técnica.
- Armazenamento não monitorado — mesma causa raiz documentada nas
  Fases 151.3/152.2 (sem métrica confiável, sem varredura por
  performance).
- Confirmação visual interativa: não realizada por mim — mesma razão
  de sempre.
