# Fase 144 — Redesign da tabela "Distribuição por responsável"

## 1. Objetivo

Modernizar o bloco "Distribuição por responsável" da Visão de equipe
(`/app?visao=equipe`), que antes era uma pilha de `<li>` com rótulos
repetidos em cada linha e espaçamento horizontal excessivo entre nome e
indicadores, sem alterar nenhuma regra de negócio (contagens,
ordenação, permissões, isolamento multi-tenant).

## 2. Antes / depois

**Antes**: `<ul data-distribuicao-equipe>` com um `<li>` por
responsável; cada linha repetia os 4 rótulos ("negociações abertas",
"atrasados", "hoje", "próximos") dentro de um `<dl>` próprio.

**Depois**: `<table>` de verdade (componentes `Table`/`TableHeader`/
`TableBody`/`TableFooter`/`TableCaption` do design system, já usados em
`AnalyticsTopImoveis`), com:

- Cabeçalho único ("Responsável", "Em aberto", "Atrasadas", "Hoje",
  "Próximas"), nunca repetido por linha.
- Larguras fixas em % (`table-fixed`): 36% para o responsável, 16% para
  cada indicador — elimina o espaço excessivo entre nome e números.
- Números tabulares (`tabular-nums`) alinhados ao centro nas colunas de
  indicador.
- Badges discretos e coloridos para valores positivos; valores zerados
  ficam em texto neutro, sem badge.
- Avatar com cor de fundo determinística por pessoa (hash do
  `memberId`), nunca aleatória entre renderizações; "Sem responsável"
  mantém o tratamento neutro de sempre (ícone, nunca iniciais
  inventadas, nunca cor da paleta).
- Linha de rodapé "Total geral", com fundo cinza suave e borda superior
  (via `TableFooter`, que já trazia esse estilo pronto no design
  system).
- Legenda (`TableCaption`) reforçando que a lista é alfabética, não um
  ranking.

## 3. Arquivos alterados

- `src/components/admin/CentralEquipe.tsx` — redesenho da seção.
- `tests/e2e/central-equipe.spec.ts` — testes migrados da estrutura
  `<ul>/<li>/<dl>` para `<table>`; 2 testes novos (cabeçalhos únicos e
  soma do Total geral).

## 4. Decisões de design

- **Uma única tabela responsiva, sem view mobile paralela**: o padrão
  já usado em `AnalyticsTopImoveis` esconde colunas em telas estreitas
  (`hidden sm:table-cell`), mas aqui o pedido explícito era "mantendo
  todos os valores e seus respectivos rótulos" em qualquer largura. Uma
  segunda renderização (cards empilhados) dobraria a superfície de
  teste e de acessibilidade para o mesmo dado. `table-fixed` com
  larguras em % já garante, por construção, que a tabela nunca excede
  100% da largura do contêiner — a única célula que pode "sobrar" é a
  de texto, que quebra linha (nunca estica a tabela).
- **Cores dos indicadores**: o projeto não tinha tokens semânticos para
  "em aberto / atrasadas / hoje / próximas" (só "info/atencao/positivo/
  negativo", de `CartaoEstatistica`), então foram usadas classes
  Tailwind diretas (`blue-50/700`, `red-50/700`, `amber-50/700`,
  `emerald-50/700`) — mesmo padrão já adotado pelo próprio
  `CabecalhoSecao` para o tom "azul".
- **Total geral somado em memória, não de `resumo`**: `resumo` (os 4
  KPIs do topo) é deliberadamente o total EXATO da organização, que
  pode incluir compromissos órfãos sem negociação (`semNegociacao`) —
  por isso pode ser diferente da soma por responsável. Somar a partir
  das próprias linhas da tabela (`somaDosMembros`) garante que "Total
  geral" sempre bate com o que está visível, sem nenhuma consulta nova
  ao banco.
- **`!whitespace-normal` (com `!important`)**: a base dos componentes
  `TableHead`/`TableCell` do design system já vem com
  `whitespace-nowrap`. Passar `whitespace-normal` por `className` não
  teve prioridade garantida sobre essa classe-base na ordem de geração
  do Tailwind (diferente de utilitários numéricos como `h-10`/`h-11`,
  cuja ordem de override é previsível) — na prática, em 375px, isso
  causava overflow silencioso dentro do scroll interno do próprio
  `<Table>`, cortando a última coluna. Resolvido forçando a
  especificidade com `!whitespace-normal`.
- **Avatar sempre 36×36px** (`size-9`, o padrão do componente
  `Avatar`), igual em qualquer largura de tela — não foi reduzido em
  mobile para não contrariar a medida explícita do pedido.

## 5. Limitação conhecida

Em 375px, um nome muito longo e sem espaços internos ("Organização E2E
Central", nome de fixture de teste, não um nome de pessoa real) pode
quebrar no meio da palavra ("Organiza/ção"). Não há perda de conteúdo
nem corte — é só uma quebra menos elegante no pior caso de largura
mínima testada. Nomes reais de responsáveis (primeiro + último nome)
não exibem esse efeito, porque quebram naturalmente no espaço entre as
palavras.

## 6. Testes

- `npx tsc --noEmit` — limpo.
- `npx eslint` nos dois arquivos — limpo.
- `npx vitest run` — 3992/3992 (suíte completa).
- `npm run build` — build de produção limpo.
- `npm run test:e2e -- tests/e2e/central-equipe.spec.ts` — 22/22,
  incluindo os 7 breakpoints exigidos (375/390/768/1024/1366/1440/1920,
  sem rolagem horizontal) e os 2 testes novos desta fase.
- Homologação visual real: login como `owner-central@e2e.test`
  (organização com equipe/negociações seedadas), screenshots em
  1440px e 375px — confirmados cabeçalho único, cores dos indicadores,
  avatar colorido determinístico, "Sem responsável" neutro, Total geral
  com fundo destacado, e (após o ajuste de `!whitespace-normal`)
  nenhuma coluna cortada em mobile.

## 7. Parecer

**GO.** Implementado, testado (unitário + e2e + build + homologação
visual em navegador real) e pronto para publicação.
