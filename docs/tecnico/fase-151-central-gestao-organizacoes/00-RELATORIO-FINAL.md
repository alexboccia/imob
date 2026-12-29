# Fase 151 — Central de Gestão de Organizações SaaS

## Escopo entregue nesta publicação: Fase 151.1

O brief da Fase 151 divide o trabalho em 5 subfases (151.1 a 151.5). Esta
entrega cobre **integralmente a 151.1 — Dashboard e redesign da
listagem**. As subfases 151.2 (ficha individual), 151.3 (monitoramento de
utilização dos planos), 151.4 (onboarding de clientes) e 151.5 (bateria
completa de segurança/performance/homologação dedicada a todo o módulo)
**ficam explicitamente pendentes** para publicações seguintes — ver seção
"Limitações e pendências".

Reportar a Fase 151 como "concluída" sem essa divisão seria inventar
trabalho não feito; o brief pede exatamente o contrário ("diferencie no
relatório final aquilo que foi efetivamente homologado daquilo que
eventualmente ainda depende").

## 1. Diagnóstico inicial

- Módulo existente (`src/app/platform/organizations/page.tsx`): listagem
  paginada server-side, sem nenhum indicador agregado, sem distinção entre
  status operacional e status de assinatura, sem indicação de Demo/
  pendências na própria linha, apenas visão em tabela.
- `Organization.isDemo` (Fase 126) e o filtro "mostrar demos" já existiam e
  foram preservados sem alteração de comportamento.
- `Subscription`/`Invoice`/`BillingEvent` (Fase 150/150.1) já tinham toda a
  camada de agregação financeira pronta (`src/lib/billing/dashboard-
  financeiro.ts`) — reaproveitada como referência de padrão, não
  duplicada: a Fase 151.1 não reimplementa nenhum cálculo financeiro, só
  lê `Subscription.status` para rotular a linha da listagem.
- `OrganizationLimitOverride`/`PlanLimit` (monitoramento de utilização) já
  existem e são usados em `src/lib/entitlements.ts` — não tocados nesta
  subfase; ficam para a 151.3.
- `OrganizationDomain.status` (`PENDING`/`VERIFIED`/`ACTIVE`/`FAILED`/
  `DISABLED`) já existe — usado aqui como o único sinal real de
  "pendência de configuração" nesta subfase (domínio cadastrado mas nunca
  validado). Fases futuras podem ampliar essa definição.
- Nenhum modelo novo foi criado. Nenhuma migration foi necessária — toda a
  Fase 151.1 é read-only sobre o schema existente.

## 2. O que foi implementado

- **`src/lib/platform/organizations-dashboard.ts`** (novo) — camada de
  agregação, mesmo padrão de `billing/dashboard-financeiro.ts`:
  `buscarIndicadoresOrganizacoes`, `buscarDistribuicaoPorPlano`,
  `buscarDistribuicaoStatusOperacional`, `buscarDistribuicaoDemoComercial`,
  `buscarCrescimentoOrganizacoes` (6/12 meses, só histórico real por
  `createdAt`, nunca inventado).
- **11 indicadores reais** no topo de `/platform/organizations`: total,
  ativas, suspensas, Demo, comerciais, assinaturas ativas (excluindo
  Demo), novas no mês, total de usuários (vínculos `OrganizationMember`),
  total de imóveis, domínios ativos, organizações com pendências.
- **Listagem enriquecida**: cada linha agora mostra badge de Demo, status
  da assinatura mais recente (Trial/Ativa/Em atraso/Cancelada/—) e um
  indicador de domínio pendente — sem nenhuma consulta N+1 (tudo incluído
  na mesma consulta paginada via `select`/relações aninhadas).
- **Novos filtros**: por status de assinatura e por "com pendências",
  somados aos já existentes (busca, status operacional, plano, Demo).
- **Duas modalidades de visualização** (tabela — padrão — e cards),
  alternáveis sem nova requisição ao servidor, com a preferência do
  operador persistida em `localStorage` (mesmo padrão de
  `SidebarColapsavel.tsx`/`GrupoNavAdmin.tsx`: `useSyncExternalStore`,
  sem `useEffect` com `setState`, sem mismatch de hidratação).

## 3. Regra comercial preservada

Todo indicador com a palavra "comercial" ou "assinatura ativa" filtra
`isDemo: false` explicitamente — nunca por omissão (mesma regra fixa da
Fase 150). Os indicadores puramente operacionais (total, ativas,
suspensas, usuários, imóveis) contam a base técnica inteira, Demo
incluída, porque descrevem o que está rodando na plataforma, não receita.

## 4. Segurança e isolamento multi-tenant

- `requirePlatformOperator()` continua sendo a única porta de entrada da
  página — inalterado.
- `OrganizationMember`/`Property` são modelos tenant-scoped: toda consulta
  agregadora cross-tenant usa `prismaPlatform` (a via de escape já
  documentada e usada desde a Fase 150), nunca `prisma` direto — confirmado
  por um teste que falha explicitamente sem essa correção (mesma lição da
  Fase 150.1, redescoberta e corrigida antes do commit, não depois).
- Nenhuma escrita nova foi introduzida nesta subfase — é 100% leitura.

## 5. Performance

- Zero consultas N+1: a listagem paginada já trazia `_count` por relação;
  a Fase 151.1 só adiciona `select` de campos/relações já carregadas na
  mesma query (`subscriptions` com `take: 1`, `domains` filtrado por
  status).
- Os 11 indicadores rodam em paralelo (`Promise.all`), sem nenhuma
  varredura completa de tabela além de `count()`/`groupBy()` agregados no
  Postgres.
- Nenhuma dependência nova instalada. Nenhum custo de infraestrutura
  adicionado.

## 6. Testes executados

- `tsc --noEmit`: limpo.
- `eslint` nos arquivos tocados: limpo.
- Suíte completa: **4192/4192 testes passando** (3 novos, em
  `tests/integration/platform-organizations-dashboard.test.ts`):
  - EA) organização Demo com assinatura ativa não conta como cliente
    comercial com assinatura ativa.
  - EB) `buscarDistribuicaoDemoComercial` classifica Demo e comercial
    corretamente.
  - EC) organização com domínio `PENDING` entra em
    `organizacoesComPendencias`.
- `next build` (produção): concluído sem erros, todas as rotas existentes
  (incluindo `/platform/organizations` e `/platform/organizations/[id]`)
  continuam compilando.

## 7. Limitações e pendências (explícitas)

- **151.2 (ficha individual)**: não iniciada nesta publicação. A página
  `organizations/[id]/page.tsx` permanece exatamente como estava.
- **151.3 (monitoramento de limites com barras de progresso
  verde/amarelo/laranja/vermelho)**: não iniciada. `entitlements.ts`
  segue intocado.
- **151.4 (onboarding/checklist de implantação)**: não iniciada. Nenhum
  modelo novo de checklist foi criado.
- **Cadastro de novas organizações em etapas** (seção 8 do brief): não
  alterado nesta publicação — `organizations/nova` continua em uma única
  tela.
- **Menu de ações rápidas por organização** (seção 9): não implementado
  nesta subfase — permanece o acesso único via "abrir ficha" (clique no
  nome).
- **Gráficos de distribuição visual** (donut/barras para plano, status,
  Demo×comercial, crescimento): as funções de agregação já existem em
  `organizations-dashboard.ts`, prontas para serem consumidas por
  componentes de gráfico — a renderização visual fica para a próxima
  publicação, junto com os indicadores adicionais do resto do brief, para
  manter esta publicação dentro de um escopo testável e revisável de uma
  vez.
- Confirmação visual interativa em produção (clicar nos novos filtros,
  alternar tabela/cards, ver os indicadores renderizados) **não foi
  realizada por mim** — por instrução explícita da Fase 150.1, reafirmada
  implicitamente aqui, não solicito nem uso credenciais do Platform Admin.
  Fica para o Super Admin confirmar visualmente; ver roteiro no documento
  de homologação.
