# Fase 152 — Central de Gestão de Planos SaaS

## Escopo entregue nesta publicação: Fase 152.1

O brief da Fase 152 divide o trabalho em 6 subfases (152.1 a 152.6),
mesmo padrão de divisão incremental já usado nas Fases 150 e 151. Esta
entrega cobre **integralmente a 152.1 — Dashboard e redesign visual**.
As subfases seguintes (152.2 comparador, 152.3 ficha individual, 152.4
gestão comercial/versionamento, 152.5 integrações, 152.6 auditoria
final) ficam para publicações seguintes.

## 1. Diagnóstico inicial

- Módulo existente (`src/app/platform/plans/page.tsx`): grid de cards
  simples, sem indicadores agregados, sem distinção entre organizações
  vinculadas e assinaturas comerciais, sem ícones/cores por plano.
- **Catálogo real confirmado no banco (seção 4 do brief)** — leitura
  direta, não assumida:

  | Plano | Preço | Imóveis | Fotos/imóvel | Usuários | CRM | Trial |
  |---|---:|---:|---:|---:|---:|---:|
  | STARTER | R$ 0 | 10 | 5 | 1 | 100 | 14 dias |
  | BASICO | R$ 99 | 50 | 10 | 1 | 500 | — |
  | PRO | R$ 249 | 250 | 20 | 5 | 5.000 | — |
  | PREMIUM | R$ 499 | 1.000 | 40 | 15 | ilimitado | — |

  **Idêntico** à tabela de referência do brief — nenhuma divergência
  encontrada, nenhum ajuste de catálogo foi necessário ou feito.
- `Organization.priceMonthlyCentsOverride` (Fase P.9) já é o mecanismo
  de "preço contratado diverge do catálogo" — confirmado por leitura de
  `precoEfetivoCents` (`src/lib/entitlements.ts`), reaproveitado sem
  alteração.
- `OrganizationLimitOverride` (Fase P.9) já é o mecanismo de "limite
  contratado diverge do plano" — mesma lógica de `limiteEfetivoDoCatalogo`,
  reaproveitada sem alteração.
- Alterar o preço/limite de um `Plan` **nunca** reescreve
  `priceMonthlyCentsOverride`/`OrganizationLimitOverride` de organizações
  existentes — confirmado por leitura de `alterarPlano`/
  `atualizarPlano` (`src/app/platform/plans/[id]/actions.ts`): a
  separação entre catálogo e condição contratada pedida na seção 4
  (Fase 152.4) **já existe estruturalmente** desde a Fase P.9. Isso
  muda o escopo real da 152.4: não é "criar" essa separação, é
  construir a INTERFACE de análise de impacto em cima dela.
- `src/lib/billing/dashboard-financeiro.ts` (Fase 150) já calcula MRR/
  ARR/assinaturas ativas globais e receita por plano (por NOME, não por
  ID) — reaproveitado via `buscarIndicadoresFinanceiros`, nunca
  duplicado.
- Página pública de preços (`src/app/institucional/planos/page.tsx`):
  **confirmado que é inteiramente estática/hardcoded** — não lê
  `Plan` do banco. Isso é uma descoberta relevante para a Fase 152.5
  ("Integração com a página pública de preços") — documentada como
  achado desta subfase, tratamento fica para 152.5 (ver pendências).

## 2. O que foi implementado (152.1)

- **`src/lib/platform/plans-dashboard.ts`** (novo) — camada de
  agregação: `buscarIndicadoresPlanos` (10 indicadores), e
  `buscarPlanosComMetricas` (organizações vinculadas, assinaturas
  comerciais e MRR, **por `planId`**, não por nome — corrige a
  ambiguidade teórica de `buscarReceitaPorPlano`, que agrupa por nome).
  `buscarDistribuicaoOrganizacoesPorPlano` fica pronta para o gráfico
  da 152.1 visual (ver pendências — o gráfico em si fica para o
  refinamento visual seguinte, junto dos demais pedidos no brief).
- **Indicadores**: total de planos, disponíveis/indisponíveis,
  organizações vinculadas (operacional — toda organização, Demo
  incluída), assinaturas comerciais ativas (financeiro — exclui Demo),
  MRR, ARR, plano com mais organizações, plano com maior receita,
  organizações em avaliação (trial).
- **`src/lib/billing/dashboard-financeiro.ts`**: `FILTRO_ORGANIZACAO_REAL`
  passou a ser exportado (era privado) — reaproveitado por
  `plans-dashboard.ts` em vez de redefinir um filtro equivalente.
- **Catálogo visual redesenhado**: cada card agora mostra status
  comercial com badge Disponível/Indisponível, acento de cor por
  posição comercial, quantidade de organizações vinculadas E de
  assinaturas comerciais (números diferentes, lado a lado, com
  tooltip explicando a diferença), MRR do plano.

## 3. Regra comercial preservada

Toda métrica com a palavra "comercial" ou "MRR"/"ARR" exclui
`isDemo: true` e `active: false` explicitamente (reaproveitando
`FILTRO_ORGANIZACAO_REAL`) — nunca por omissão, mesma regra fixa desde
a Fase 150. "Organizações vinculadas" é deliberadamente diferente:
conta TODA organização com aquele plano, porque descreve a base técnica,
não a receita.

## 4. Segurança

- `requirePlatformOperator()` continua sendo a única porta de entrada —
  inalterado.
- Nenhuma escrita nova nesta subfase — 100% leitura.
- Nenhuma consulta nova sobre modelo tenant-scoped sem `organizationId`
  explícito no `where` ou sem relação aninhada (confirmado por auditoria
  dedicada antes do commit) — `Subscription` é sempre lido via relação
  aninhada dentro de uma consulta de `Organization`, nunca top-level
  sem escopo.

## 5. Performance

- `buscarPlanosComMetricas` roda em 2 consultas (planos + organizações
  com suas assinaturas mais recentes aninhadas), nunca uma consulta por
  plano nem por organização.
- Todos os indicadores rodam em paralelo (`Promise.all`).
- Nenhuma dependência nova instalada. Nenhum custo de infraestrutura
  adicionado.

## 6. Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- Suíte completa: **4220/4220 testes passando** (5 novos, em
  `tests/integration/platform-plans-dashboard.test.ts`):
  - GA) MRR usa o preço EFETIVO (override vence catálogo).
  - GB) organização Demo com assinatura ativa não conta como comercial.
  - GC) organização suspensa com assinatura ativa não conta como
    comercial.
  - GD) `buscarIndicadoresPlanos` smoke test (forma e consistência
    interna, não valor absoluto global — mesma lição de isolamento da
    Fase 151.1 sob `fileParallelism`).
  - GE) organização em plano trial conta como "em avaliação".
- `next build` (produção): concluído sem erros.

## 7. Limitações e pendências (explícitas)

- **152.2 (comparador de planos)**, **152.3 (ficha individual
  reestruturada)**, **152.4 (gestão comercial/versionamento/análise de
  impacto)**, **152.5 (integrações e monitoramento)**, **152.6
  (auditoria final)**: não iniciadas nesta publicação.
- **Gráficos da 152.1** (distribuição por plano, receita por plano,
  crescimento, novas contratações/cancelamentos, upgrades/downgrades,
  conversão de trials): a camada de dados
  (`buscarDistribuicaoOrganizacoesPorPlano`) já existe; a renderização
  visual fica para a próxima publicação, para manter esta entrega
  revisável de uma vez só — mesmo critério já usado na Fase 151.1
  (que também deixou os gráficos de card pra depois da listagem
  básica).
- **Conversão de trials**: não implementada — não existe hoje nenhum
  registro confiável de "esta organização começou num plano trial e
  depois migrou para X", porque trocar de plano não deixa marca
  histórica do plano anterior (`Organization.planId` é sobrescrito, sem
  histórico). Calcular isso exigiria um novo registro histórico
  (`BillingEvent` já tem `ASSINATURA_INICIADA`, mas não guarda o plano
  anterior) — fica como pendência técnica explícita para 152.4/152.5,
  nunca inventado.
- **Página pública de preços é inteiramente estática** — achado
  documentado nesta subfase, não interrompeu a página pública do jeito
  que ela já funciona. A integração real com o catálogo do banco
  (seção 13 do brief) é um trabalho de risco calculado (poderia mudar
  preços publicamente exibidos se o conteúdo estático divergir do
  banco — não diverge hoje, confirmado na seção 1) e fica para a Fase
  152.5, feita com cautela extra.
- Confirmação visual interativa em produção não foi realizada por
  mim — mesma razão já registrada desde a Fase 150.1 (não solicito nem
  uso credenciais do Platform Admin).
