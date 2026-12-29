# Fase 150.1 — Refinamento Visual e Investigação da Divergência de Data

## 1. Investigação obrigatória — divergência 24/01/2027 → 23/01/2027

### Causa raiz confirmada

`Subscription.currentPeriodStart`/`currentPeriodEnd` (e `Invoice.dueDate`/`paidAt`) nascem de `<input type="date">` no formulário de Cobrança (`atualizarCobranca`). Um `<input type="date">` com valor `"2027-01-24"`, passado por `new Date("2027-01-24")`, é interpretado pelo JavaScript como **meia-noite UTC daquele dia** (`2027-01-24T00:00:00.000Z`) — isso é um comportamento padrão da linguagem, não um bug da aplicação. O valor gravado no banco está correto e **não foi alterado nesta fase**.

- A tela antiga (`/platform/organizations/[id]/page.tsx`) formatava essa data com `data.toLocaleDateString("pt-BR")`, **sem especificar `timeZone`** — nesse caso o JavaScript usa o fuso do próprio processo Node.js. Os containers desta aplicação na DigitalOcean rodam com fuso **UTC** (padrão de imagem Docker, confirmado por não haver nenhuma configuração de `TZ` no Dockerfile/`app.yaml`), então essa formatação "sem fuso" na prática lia de volta em UTC — e por isso mostrava corretamente `24/01/2027`.
- A Central Financeira (Fase 150), ao construir as novas telas, formatava a mesma data explicitamente com `timeZone: "America/Sao_Paulo"` (UTC−3). Isso subtrai 3 horas de uma meia-noite UTC — `2027-01-24T00:00:00Z` vira `2027-01-23T21:00:00-03:00`, e o `toLocaleDateString` extrai o DIA desse resultado: `23/01/2027`.

**Veredito**: bug de apresentação introduzido na Fase 150, não um erro do dado nem do fuso do servidor. O dado no banco sempre representou "24 de janeiro" como intenção de calendário; só a Fase 150 passou a lê-lo errado.

### Correção

`currentPeriodStart`/`currentPeriodEnd`/`dueDate`/`paidAt` são **rótulos de calendário** ("o dia tal"), nunca instantes que precisem respeitar o fuso horário real de uma organização — a mesma pessoa que digitou "24/01" no formulário quer ver "24/01" de volta, nunca "poderia ser 23 ou 24 dependendo de quem está olhando". A correção, portanto, não é "usar o fuso certo" — é **nunca aplicar conversão de fuso a um valor que não representa um instante real**.

Criada `formatarDataCalendario()` em `src/lib/mes-cobranca.ts`, que sempre lê em `timeZone: "UTC"` (recuperando exatamente o dia que foi digitado, independente do fuso do servidor ou de quem está vendo a tela) — usada agora nos 6 pontos que antes usavam `America/Sao_Paulo` incorretamente: `AssinaturasTab`, `InadimplenciaTab`, `VisaoGeralTab`, `RelatoriosTab` e a exportação CSV.

Um efeito colateral do mesmo bug também foi corrigido em `marcarFaturaPaga`: o valor padrão de `paidAt` (quando o Super Admin não informa uma data) era `new Date()` — um INSTANTE real, não um rótulo de calendário. Isso criava uma inconsistência: às vezes `paidAt` era instante, às vezes era rótulo de calendário, dependendo de como a fatura foi marcada como paga. Agora o padrão é sempre "hoje, como rótulo de calendário em America/Sao_Paulo" (`hojeEmSaoPauloComoDataUTC()`), calculado corretamente a partir do fuso real de operação (não `toISOString().slice(0,10)`, que daria o dia em UTC e erraria perto da meia-noite de Brasília).

### Testes de regressão

- `src/lib/mes-cobranca.test.ts`: `formatarDataCalendario` nunca perde um dia (testa exatamente o caso 24/01/2027).
- `tests/integration/platform-cobranca-dashboard.test.ts` (teste "DG"): ponta a ponta — grava `dataProximaCobranca: "2027-01-24"` via `atualizarCobranca`, lê de volta do banco, confirma `24/01/2027`.

## 2. Refinamento visual (Visão geral)

Nenhuma arquitetura foi reconstruída — mesmas 5 abas, mesmas Server Actions, mesma camada de agregação (`dashboard-financeiro.ts`). Mudanças concentradas em `VisaoGeralTab.tsx` e `GraficosFinanceiros.tsx`:

- **4 indicadores em destaque** (MRR, Recebido no mês, Em aberto no mês, Vencido/inadimplência) viraram cards "hero": maiores, coloridos (azul/verde/âmbar/vermelho), com ícone, **navegáveis** — cada um é um link direto pro registro correspondente (Assinaturas, Relatórios filtrado por pago, Faturas do mês, Inadimplência).
- **Os 8 indicadores restantes** (ARR, taxa de inadimplência, taxa de recebimento, ticket médio, assinaturas ativas, novas no mês, cancelamentos, churn) foram compactados numa grade densa de cards pequenos com ícone — ocupam uma fração do espaço que ocupavam antes, sem perder nenhuma informação.
- **Gráficos movidos pra logo após os 4 indicadores hero** (antes ficavam depois de tudo, quase no fim da página) — ficam visíveis sem rolar a página inteira.
- **Receita por plano** passou de gráfico de barras horizontais para **gráfico de rosca** (mesmo padrão visual de "Situação das faturas"), com legenda lateral mostrando plano, quantidade de assinaturas, valor e participação percentual.
- **Atalhos operacionais** no topo da aba: "Lançar faturas do mês", "Ver inadimplência", "Gerar relatório" — pulam direto pra ação mais comum sem precisar trocar de aba primeiro.
- **Ícones** (lucide-react, já era a biblioteca de ícones do projeto) em todos os cards hero, compactos, nos 4 cabeçalhos de gráfico e nos atalhos.
- **Menu lateral do Platform Admin** traduzido: "Dashboard" → "Painel", "Organizations" → "Organizações", "Plans" → "Planos", "Operators" → "Operadores", "Audit" → "Auditoria" (resquícios em inglês do início do projeto, sem relação com esta fase, mas pedidos explicitamente no briefing).

## 3. Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo (mesmos 2 warnings pré-existentes de parâmetro não utilizado, já aceitos desde a Fase 150).
- `npm run build`: build de produção completo, sem erros.
- Suíte completa: **4189/4189 testes passando** (241 arquivos), incluindo os 7 novos desta subfase (6 em `mes-cobranca.test.ts` + 1 de regressão ponta a ponta em `platform-cobranca-dashboard.test.ts`).

## 4. Homologação

Ver `03-HOMOLOGACAO-150-1.md`.
