# Fase 150 — Central Financeira SaaS (Platform Admin)

## 1. Diagnóstico inicial

Antes desta fase, o módulo de Cobrança (Fase anterior) já existia em `/platform/cobranca` com:
- Área de Cobrança por organização (`/platform/organizations/[id]`): status/datas de assinatura, editáveis manualmente.
- Uma tela única listando organizações, com lançamento individual de fatura, marcar como paga e anular.

Achados do diagnóstico:
- `Invoice`/`Payment`/`BillingEvent` existiam no schema (Prisma) desde a Fase P.9, **sem nenhum writer em código de produto** até a fase de Cobrança anterior começar a usar `Invoice`/`Payment`. `BillingEvent` continuava sem nenhum writer.
- Não há gateway de pagamento integrado (`src/lib/billing/provider.ts` documenta isso explicitamente: contrato preparatório, zero chamadas).
- `Organization.isDemo` já existia e já era usado para excluir organizações Demo de e-mails reais e do feed de portais — mas **não** era aplicado a nenhum cálculo financeiro, porque não havia cálculo financeiro agregando organizações.
- `recharts` já era a biblioteca de gráficos do projeto (Dashboard interno, Analytics) — nenhuma dependência nova foi necessária.
- Modelos de assinatura/organização/plano/fatura/pagamento, permissões (`PAPEIS_PLATAFORMA_TUDO`), auditoria (`logPlatformActivity`) e isolamento multi-tenant (`prisma` vs `prismaPlatform`) já estavam maduros e foram inteiramente reaproveitados — nenhuma regra de negócio duplicada.
- Próxima fase disponível na numeração: **150** (última fase documentada era 149).

## 2. Decisão de escopo

Mantido o modelo de cobrança manual pedido no briefing (seção 7): nenhum gateway de pagamento foi contratado ou integrado, nenhuma cobrança real foi disparada. Esta fase adiciona:

1. Uma camada de agregação financeira pura (`src/lib/billing/dashboard-financeiro.ts`).
2. Uma Central Financeira em abas em `/platform/cobranca` (Visão geral / Assinaturas / Faturas / Inadimplência / Relatórios).
3. Lançamento de fatura **em lote**.
4. Os dois primeiros writers de `BillingEvent` (prospectivos — ver seção 4).
5. Exportação de relatório em CSV (abre nativamente no Excel).

## 3. Arquitetura

```
src/lib/mes-cobranca.ts                     — util puro: mês "YYYY-MM" ↔ intervalo de datas
src/lib/billing/dashboard-financeiro.ts     — TODA agregação financeira (só leitura, prismaPlatform)
src/app/platform/cobranca/
  page.tsx                                  — shell: abas + navegação de mês
  TabsNav.tsx                               — nav das 5 abas
  VisaoGeralTab.tsx                         — indicadores + gráficos + próximas cobranças
  AssinaturasTab.tsx                        — tabela de assinaturas (todas as orgs, inclusive Demo/suspensas)
  FaturasTab.tsx                            — lançar/marcar paga/anular, individual e em lote
  InadimplenciaTab.tsx                      — faturas vencidas, dias em atraso
  RelatoriosTab.tsx                         — filtros + link de exportação CSV
  GraficosFinanceiros.tsx                   — 4 gráficos recharts (client component)
  actions.ts                                — lancarFatura, marcarFaturaPaga, anularFatura, lancarFaturasEmLote
  LancarFaturaForm.tsx / FaturaAcoesForm.tsx / LancarFaturasEmLoteForm.tsx — forms client
src/app/api/platform/cobranca/export/route.ts — exportação CSV (GET, autenticado)
```

Nenhuma migration foi necessária — todos os campos usados (`Invoice`, `Payment`, `BillingEvent`, `Organization.isDemo`, `Subscription.*`) já existiam no schema.

## 4. Regras de negócio e fórmulas

Todas em `dashboard-financeiro.ts`, nunca duplicadas na UI.

- **Exclusão de Demo**: `FILTRO_ORGANIZACAO_REAL = { isDemo: false, active: true }`, aplicado em toda consulta financeira. A aba Assinaturas é a única exceção deliberada (mostra todas, inclusive Demo/suspensas — é gestão, não receita).
- **MRR** = soma do preço mensal efetivo (`precoEfetivoCents`, já existente em `entitlements.ts`) das organizações reais com `Subscription.status = ACTIVE`.
- **ARR** = MRR × 12.
- **Faturado no mês** = soma de `Invoice.amountCents` com `dueDate` no mês e `status != VOID`.
- **Recebido no mês** = soma das faturas do mês com `status = PAID`.
- **Em aberto no mês** = soma das faturas do mês com `status = OPEN`.
- **Vencido (total)** = soma de TODAS as faturas `OPEN` com `dueDate` no passado, de qualquer mês — inadimplência é um estado presente, não um recorte mensal.
- **Taxa de inadimplência** = vencido / (faturado do mês + vencido) × 100.
- **Taxa de recebimento** = recebido / (recebido + em aberto) × 100.
- **Ticket médio** = MRR / assinaturas ativas.
- **Novas assinaturas no mês** = `Subscription` com `createdAt` no mês e `status in (ACTIVE, PAST_DUE)`.
- **Cancelamentos no mês** = `BillingEvent` do tipo `ASSINATURA_CANCELADA` criado no mês.
- **Churn** = cancelamentos / (ativas atuais + cancelamentos) × 100 — aproximação; não existe snapshot histórico de "quantas estavam ativas no início do mês".
- **Próximas cobranças** = assinaturas `ACTIVE` ordenadas por `currentPeriodEnd`, 8 mais próximas.

### Histórico (seção 3 do briefing: "não invente indicadores históricos")

- **Evolução financeira / Situação das faturas / Receita por plano**: leem `Invoice`/`Subscription` reais — corretos desde já, crescem conforme faturas forem lançadas mês a mês.
- **Crescimento da base (novas/cancelamentos por mês)**: depende de `BillingEvent`, que **só passou a ser escrito a partir desta fase** (em `atualizarCobranca`, ver `organizations/[id]/actions.ts`). Meses anteriores à Fase 150 mostram `0` real (ausência de evento = ausência de cancelamento registrado, a mesma coisa do ponto de vista do produto), nunca um valor inventado. A UI tem uma nota explícita disso.

## 5. Segurança e integridade

- Toda leitura passa por `requirePlatformOperator()` (sessão + operador ativo), em `page.tsx` e em cada Route Handler/Server Action — defesa em profundidade, nunca só escondendo um botão no frontend.
- Toda escrita (`lancarFatura`, `marcarFaturaPaga`, `anularFatura`, `lancarFaturasEmLote`, `atualizarCobranca`) exige `PAPEIS_PLATAFORMA_TUDO` (hoje só `SUPER_ADMIN`) — reforçado no backend, testado (ver seção 6).
- **Idempotência de fatura**: um `findFirst` por organização+mês com `status != VOID` bloqueia um segundo lançamento antes de criar — tanto no lançamento individual quanto no lote. Anular libera o mês pra um novo lançamento.
- **Prevenção de concorrência**: `marcarFaturaPaga` atualiza `Invoice.status` e cria o `Payment` na MESMA transação (`$transaction`) — nunca uma fatura marcada paga sem o pagamento correspondente.
- **Irreversibilidade correta**: fatura `PAID` nunca pode ser anulada (apagaria o rastro de um pagamento real); fatura `PAID`/`VOID` nunca pode ser marcada como paga de novo.
- **Transições de status**: reaproveita a tabela `transicaoPermitida`/`ESTADOS_ASSINATURA` já existente (`src/lib/assinatura.ts`) — nenhuma regra nova inventada.
- **Auditoria**: toda escrita grava em `PlatformAuditLog` (`INVOICE_CREATED`, `INVOICE_PAID`, `INVOICE_VOIDED`, `INVOICE_BATCH_CREATED`, `BILLING_UPDATED`).
- **Isolamento multi-tenant**: `Invoice`/`Subscription`/`BillingEvent` são tenant-scoped (extensão Prisma de `src/lib/prisma.ts`); toda leitura/escrita cross-organização nesta fase usa `prismaPlatform` explicitamente — a mesma via de escape documentada e já usada nas fases anteriores de Platform Admin, nunca um bypass novo.
- **CSV injection**: a exportação prefixa com aspas simples qualquer célula que comece com `= + - @` ou tab, antes de escapar aspas duplas — mitiga fórmula maliciosa se o nome de uma organização algum dia contiver isso.

## 6. Performance

- Nenhum índice novo necessário: `Invoice.dueDate`/`organizationId`, `Subscription.organizationId`/`createdAt` e `BillingEvent.organizationId`/`createdAt`/`type` já são cobertos pelas FKs e pela baixa cardinalidade esperada (número de organizações, não de leads).
- Agregação em memória (JS), não em SQL `GROUP BY` — decisão consciente: o volume esperado (dezenas a poucas centenas de organizações) torna isso mais simples e seguro que escrever `groupBy` do Prisma para cada indicador, sem custo de infraestrutura adicional. Se a base crescer para milhares de organizações, essa é a primeira otimização a revisitar.
- Gráficos renderizados só na aba Visão geral (nunca pré-carregados nas outras abas, porque cada aba é uma navegação de página separada, sem JS client extra além do recharts).
- Exportação CSV é streaming simples de texto (sem biblioteca de planilha — ver seção 9, limitações).

## 7. Testes executados

- `tsc --noEmit`: limpo.
- `eslint` (todos os arquivos tocados): limpo (2 warnings pré-existentes de `_prevState`/`_formData` não utilizados, mesmo padrão já aceito em `anularFatura`).
- `npm run build`: build de produção completo, sem erros; `/platform/cobranca` e `/api/platform/cobranca/export` aparecem corretamente nas rotas.
- Suíte completa: **4182/4182 testes passando** (240 arquivos), incluindo:
  - `tests/integration/platform-cobranca-dashboard.test.ts` (6 testes novos): exclusão de Demo do MRR/ticket médio/assinaturas ativas, exclusão de Demo da receita por plano, lote nunca lança fatura pra Demo, lote é idempotente, faturas vencidas nunca incluem Demo, `atualizarCobranca` grava `BillingEvent` ao iniciar e ao cancelar.
  - `tests/integration/platform-cobranca.test.ts` (8 testes, fase anterior): seguem passando sem alteração.
  - `tests/integration/platform-plans.test.ts` (44 testes, incluindo `atualizarCobranca`): seguem passando sem alteração.

## 8. Homologação em produção

Ver `01-HOMOLOGACAO.md` para evidências (deploy, smoke test, dados de teste isolados e restauração).

## 9. Limitações e pendências conhecidas

- **Exportação é CSV, não `.xlsx` nativo**: decisão deliberada pra não adicionar uma biblioteca de planilha (custo de bundle/manutenção) quando CSV com BOM UTF-8 e separador `;` já abre corretamente no Excel em pt-BR. Se precisar de formatação/múltiplas abas num `.xlsx` de verdade, é um incremento futuro com biblioteca dedicada.
- **Crescimento da base e cancelamentos**: histórico começa a existir a partir desta fase (ver seção 4) — meses anteriores aparecem como zero real, não "sem dados".
- **Churn**: fórmula aproximada (não existe snapshot histórico de base ativa por mês); documentado no código.
- **"Novas assinaturas"** conta toda `Subscription` paga criada no mês, incluindo uma reativação depois de um cancelamento anterior (não distingue "nunca foi cliente" de "voltou a ser") — fora do escopo desta fase, não foi pedido no briefing.
- **Descontos**: não existe um campo dedicado de "desconto %" — o valor da fatura já é livremente editável no lançamento individual (campo "Valor"), que cumpre o mesmo papel.
