# Fase 152.6 — Testes, segurança, deploy e homologação

Consolidação final da Fase 152 (152.1 a 152.5), já publicadas
individualmente (commits `f5edf67`, `f8d886d`, `2d1611c`, `328ab32`,
`346d772`, todos com CI verde e produção saudável confirmados no
momento de cada deploy — o CI de `328ab32` teve uma falha E2E em
specs completamente alheios a este módulo (agenda, central-equipe,
central-trabalho, escopo-comercial, follow-up — nenhum relacionado a
Planos/Organizações), com erros de violação de chave única no
Postgres (`people`, `developments`); o rerun do mesmo job passou,
confirmando flakiness pré-existente de dados de seed, não uma
regressão desta fase). Esta subfase é a auditoria final cruzada de
todo o módulo, não uma repetição do trabalho já entregue.

## 1. Quality gates — rodados de novo, no estado final de todo o módulo

| Gate | Resultado |
|---|---|
| `tsc --noEmit` | Limpo |
| `eslint` (todo `src/app/platform/plans/`, `src/lib/platform/`, `src/components/admin/platform/`) | Limpo — zero erros, zero warnings |
| Suíte completa (`vitest run`) | **249 arquivos / 4239 testes, todos passando** |
| `next build` (produção) | Concluído sem erros |

## 2. Segurança — auditoria cruzada

- **Permissões**: todas as Server Actions de escrita introduzidas na
  Fase 152 (`congelarPrecoEAtualizarCatalogo`,
  `aplicarPrecoAOrganizacoesSelecionadas`) exigem
  `requirePlatformOperator()` + `temPapelPlataforma(...,
  PAPEIS_PLATAFORMA_TUDO)` — confirmado por grep dedicado nesta
  auditoria, não só durante a escrita de cada subfase.
  `analisarImpacto` (só leitura) exige `requirePlatformOperator()`,
  consistente com o padrão de toda página/consulta read-only do
  Platform Admin.
- **Isolamento multi-tenant**: nenhuma consulta nova em
  `plans-dashboard.ts`, `plano-detalhe.ts`, `impacto-comercial.ts`,
  `monitoramento-utilizacao.ts` ou `comparador-planos.ts` faz uma
  chamada top-level a um modelo tenant-scoped (`Property`,
  `Subscription`, `Invoice`, `BillingEvent`) sem `organizationId`
  explícito ou sem ser via relação aninhada — confirmado por grep
  dedicado, zero ocorrências.
- **Validação cross-plano**: `aplicarPrecoAOrganizacoesSelecionadas`
  valida que cada `organizationId` recebido pertence de fato ao
  `planId` informado antes de qualquer escrita (testado, Fase 152.4
  teste JG) — nunca aplica um preço de um plano a uma organização de
  outro por engano ou má-fé.
- **Dados sensíveis**: nenhuma consulta do módulo de Planos seleciona
  `passwordHash`, `feedTokenHash` ou `verificationToken` — confirmado
  por grep nesta auditoria.
- **Integridade financeira**: nenhuma fatura (`Invoice`) é tocada por
  nenhuma ação desta fase — as modalidades de preço (Fase 152.4) só
  mexem em `Organization.priceMonthlyCentsOverride`/
  `Plan.priceMonthlyCents`, nunca em faturas já emitidas.
- **Precisão monetária**: toda operação monetária usa inteiros em
  centavos (`priceMonthlyCents`/`priceMonthlyCentsOverride`), nunca
  ponto flutuante — mesmo padrão de todo o resto do projeto desde a
  Fase 150.
- **Organizações Demo**: toda métrica comercial/financeira (MRR, ARR,
  assinaturas comerciais, receita por plano, monitoramento de
  utilização) exclui `isDemo: true` explicitamente — testado em
  múltiplas subfases (151.1 EA/EB, 152.1 GB, 152.3 ID, 152.4 JA,
  152.5 KB).

## 3. Performance

- Nenhuma consulta N+1 introduzida em nenhuma das 5 subfases: toda
  listagem/agregação roda em 1-3 consultas batched no máximo,
  confirmado por leitura de código nesta auditoria.
- Nenhuma dependência nova instalada.
- Nenhum aumento de custo de infraestrutura: nenhum scheduled job
  novo foi criado (avaliado e descartado explicitamente na Fase 152.4
  para vigência futura agendada).
- Armazenamento nunca varrido via R2 em nenhuma tela — confirmado 3
  vezes (Fases 151.3, 152.2, 152.5) que não existe métrica confiável,
  e que medir ao vivo violaria a restrição de performance do brief.

## 4. Achados de negócio registrados nesta fase (não bugs de código)

1. **Separação catálogo/contratado já existia** desde a Fase P.9
   (`priceMonthlyCentsOverride`/`OrganizationLimitOverride`) — a Fase
   152.4 construiu a interface de análise e aplicação seletiva em
   cima do mecanismo existente, não o mecanismo em si.
2. **Alterar um plano afeta instantaneamente quem não tem override**
   — comportamento V1 deliberado (confirmado por leitura de código,
   não uma suposição), agora exposto explicitamente na UI.
3. **"Validação de imóveis" não é um módulo gateado por plano** — é
   configuração própria de cada organização.
4. **Não existe UI para editar módulos por plano** — módulos só são
   configurados por script/seed hoje.
5. **A página pública de preços é inteiramente estática e
   comercialmente diferente do catálogo interno** (nomes, preços e
   limites de CRM distintos) — reportado ao Super Admin antes de
   qualquer implementação, confirmado como intencional (duas vitrines
   comerciais separadas de propósito). Nenhum dos dois lados foi
   alterado.

## 5. Homologação — o que foi e o que não foi verificado

### Verificado nesta auditoria (evidência objetiva, reproduzível)

- Suíte automatizada completa (249 arquivos / 4239 testes) cobrindo:
  criação/edição/duplicação de planos (pré-existente, preservado),
  comparação de funcionalidades sem presumir pelo nome, preservação de
  preços contratados via override, limites e recursos ilimitados,
  análise de impacto de preço/limite, exclusão de receita Demo,
  segurança e permissões, isolamento multi-tenant, monitoramento de
  utilização.
- Varredura HTTP de todas as rotas tocadas em produção (tabela
  abaixo) — todas 200, nenhum erro 500, nenhuma quebra de rota
  pré-existente, incluindo a página pública de preços (confirmada
  preservada byte a byte — rota real é `/planos`, não
  `/institucional/planos`, achado corrigido durante esta própria
  varredura).

| Rota | Status HTTP |
|---|---|
| `/platform/plans` | 200 |
| `/platform/plans/nova` | 200 |
| `/platform/plans/comparar` | 200 |
| `/platform/plans/monitoramento` | 200 |
| `/platform/organizations` | 200 |
| `/platform/cobranca` | 200 |
| `/api/health` | 200 |
| `www.syntaks.com.br/planos` (página pública, deve continuar estática) | 200 |

### Não verificado por mim — fica com o Super Admin

Confirmação visual interativa (clicar nas abas da ficha de um plano,
testar o comparador visualmente, rodar uma análise de impacto ao vivo
e conferir os números na tela, testar o monitoramento de utilização
com organizações reais) não foi realizada por mim em nenhuma das 6
subfases — por instrução vigente desde a Fase 150.1, não solicito nem
uso credenciais do Platform Admin. Roteiro consolidado:

1. Abrir `/platform/plans` — conferir os 10 indicadores, os cards
   redesenhados, e os 2 novos links ("Comparar planos",
   "Monitoramento de utilização").
2. Abrir o comparador — conferir que a matriz reflete exatamente os
   módulos/limites reais de cada plano.
3. Abrir a ficha de um plano com organizações vinculadas — navegar
   pelas 8 abas, conferir "Preços e condições", rodar uma análise de
   impacto com um preço fictício (sem confirmar a aplicação) e
   conferir os números.
4. Abrir o monitoramento de utilização — conferir que as listas batem
   com o que a aba Utilização de uma organização específica (Fase
   151.3) mostra para ela.

## 6. Parecer final

**GO** para a Fase 152 (152.1 a 152.5) como entregue — todas as 5
subfases publicadas, com CI verde e produção saudável confirmados
individualmente no momento de cada deploy (a única falha de CI da
fase foi flakiness pré-existente de E2E, confirmada não-relacionada
por rerun), mais esta auditoria final cruzada sem encontrar regressão
nem problema de segurança/performance.

As pendências e achados de negócio listados na seção 4 foram todos
documentados no momento em que surgiram, com a razão técnica/de
negócio explícita — nenhum foi silenciosamente omitido ou decidido
unilateralmente (o achado da página pública foi explicitamente
levado ao Super Admin antes de qualquer ação).

A homologação visual interativa (seção 5) é a única peça que depende
de acesso externo (login do Super Admin) e não pode ser completada
por mim nesta sessão.
