# Fase 146 — Exploração inteligente de imóveis no site público

Relatório único (não dividido em 16 arquivos): o escopo real desta fase,
embora grande, é coeso o suficiente para um documento só — diagnóstico,
decisões, arquivos, testes e homologação, nessa ordem.

## 1. Diagnóstico técnico inicial

Investigado antes de implementar:

- **Elegibilidade pública**: `visibilidadePublica()` (`src/lib/visibilidade-imovel.ts`)
  é a regra central (`organizationId + status: "AVAILABLE"`), já reusada por
  `/imoveis`, `/imoveis/[id]` e `filtros-imoveis-data.ts`.
- **Achado real, pré-existente**: `visibilidadePublica()` NUNCA filtra
  `archivedAt`. Arquivar um imóvel (`arquivarImovel`, `src/app/app/imoveis/actions.ts`)
  só grava `archivedAt`/`archivedByMemberId` — nunca muda `status`. Um
  imóvel arquivado com `status: AVAILABLE` continua, hoje, aparecendo na
  listagem pública e na ficha. Bug de produto real, não introduzido por
  esta fase e fora do escopo de corrigir globalmente aqui (mudaria o
  comportamento do site público já no ar de TODAS as organizações, sem
  autorização para esse risco maior). Registrado como pendência (seção 9)
  e neutralizado localmente: a contagem/exploração desta fase usa sua
  própria regra, `{ status: "AVAILABLE", archivedAt: null }`
  (`ELEGIVEL_PARA_EXPLORACAO` em `exploracao-imoveis.ts`), então nunca
  conta nem linka um imóvel arquivado, mesmo que a listagem em si ainda
  o exiba.
- **Bairro/cidade**: campos livres (`String`) em `Property`, não um
  catálogo — dois bairros podem ter o mesmo nome em cidades diferentes
  (já tratado em `filtros-imoveis-data.ts` via `BairroComCidade`). A
  contagem de bairros desta fase reusa a MESMA disciplina: agrupa por
  `(neighborhood, city)`, nunca só `neighborhood`, e o link gerado
  sempre carrega os dois parâmetros juntos.
- **Condomínio**: `Development` (`name`, único por `(organizationId, name)`
  — nunca existem dois registros com o mesmo nome na mesma organização).
  A contagem agrupa por `developmentId` (nunca por nome), e o link usa o
  id — fecha a porta pra qualquer colisão, mesmo hipotética.
- **Tipos de imóvel**: vocabulário livre por organização
  (`PropertyTypeOption`), já usado tal qual pelos filtros existentes.
- **Configuração por tenant**: `OrganizationSettings`, já o lugar certo
  (mesmo padrão de `propertyValidationEnabled`/`propertyValidationIntervalDays`
  da Fase 145) — dois campos novos, nenhuma tabela nova.
- **Roteamento/filtros públicos**: `/imoveis` (`src/app/[orgSlug]/imoveis/page.tsx`)
  já aceita `?tipo=`, `?cidade=`, `?bairro=` — faltava só `?empreendimento=`
  (por id do Development, adicionado nesta fase).
- **Cache**: `tagFacetas`/`tagConfiguracao` (`src/lib/cache-tags.ts`) já
  existiam e já são invalidados nos pontos certos
  (`imoveis/actions.ts`, `tipos-imovel/actions.ts` para `tagFacetas`;
  a nova action desta fase para `tagConfiguracao`) — reusados tal qual,
  nenhuma infraestrutura de cache nova.

## 2. Decisões de arquitetura

- **Dois arquivos, não um** (`exploracao-imoveis-config.ts` +
  `exploracao-imoveis.ts`): o primeiro é puro (vocabulário, tipos,
  validação — zero I/O), o segundo toca Prisma. Mesmo racional já
  usado em `validacao-imovel/configuracao.ts` vs. `servico.ts`.
  Achado real durante a implementação: sem essa separação, o build de
  produção QUEBRAVA — um componente cliente (`ExploracaoImoveisConfiguracaoForm`)
  importava uma constante do arquivo com Prisma, e o bundler tentava
  levar `prisma`/`pg`/`node:module` pro navegador.
- **Categorias como `String[]`, não 4 booleanos**: a ORDEM escolhida na
  tela de configurações também é a ordem das abas no site (preservada
  pela action, que sempre persiste na ordem do catálogo
  `CATEGORIAS_EXPLORACAO_VALIDAS`, nunca na ordem de clique) — e uma 5ª
  categoria futura não pede migration.
- **Contagem por `groupBy`**, uma consulta por categoria habilitada
  (nunca as 4 por padrão, nunca N+1): `buscarSecoesExploracao` só
  calcula o que a organização de fato pediu.
- **Condomínios filtrados por `developmentId`, bairros por
  `(neighborhood, city)` juntos** — nunca por nome isolado, pela razão
  do diagnóstico acima.
- **Server Component na Home** (`[orgSlug]/page.tsx`) busca os dados;
  `ExploracaoImoveis.tsx` (Client Component) só decide aba ativa e
  "ver todos" — nenhuma consulta nova ao trocar de aba.

## 3. Arquivos criados/alterados

**Schema**
- `prisma/schema.prisma` — `OrganizationSettings.exploreImoveisEnabled`
  (`Boolean @default(false)`) e `.exploreImoveisCategorias`
  (`String[] @default([])`).
- `prisma/migrations/20261221041815_fase_146_exploracao_imoveis/` —
  aditiva, `ADD COLUMN` com default, sem backfill, sem risco a dado
  existente.

**Lib**
- `src/lib/exploracao-imoveis-config.ts` (novo) — vocabulário/tipos
  puros, seguro para Client e Server Components.
- `src/lib/exploracao-imoveis.ts` (novo) — `buscarConfiguracaoExploracaoImoveis`
  (cacheada, tag `tagConfiguracao`), `buscarSecoesExploracao`
  (cacheada, tag `tagFacetas`) e `buscarSecoesExploracaoSemCache`
  (exportada só para teste, mesmo padrão de `buscarDadosFiltrosSemCache`).

**Admin**
- `src/app/app/configuracoes/exploracao-imoveis-actions.ts` (novo) —
  `salvarConfiguracaoExploracaoImoveis`, mesmo portão de permissão
  (`PAPEIS_GESTAO_CONFIGURACOES`) e auditoria (`ActivityLog`) de
  `validacao-imoveis-actions.ts`.
- `src/components/admin/ExploracaoImoveisConfiguracaoForm.tsx` (novo) —
  switch + 4 checkboxes, botão Salvar desabilitado quando ativo sem
  categoria nenhuma (client-side, sem round-trip).
- `src/app/app/configuracoes/page.tsx` — busca a config e renderiza o
  novo card, mesmo padrão de `ValidacaoImoveisConfiguracaoForm`.

**Site público**
- `src/components/ExploracaoImoveis.tsx` (novo) — seção "Explore nossos
  imóveis": abas (só com 2+ categorias), chips com contagem, "ver
  todos" com expansão local (sem navegação), concordância de gênero
  nos rótulos.
- `src/app/[orgSlug]/page.tsx` — busca a config e as seções (só quando
  habilitada), renderiza `<ExploracaoImoveis>` entre a grade de imóveis
  e `<SecaoCaptacao>`.
- `src/app/[orgSlug]/imoveis/page.tsx` — novo parâmetro `?empreendimento=`
  (por id do Development) no `where` da listagem.

**Testes**
- `src/lib/exploracao-imoveis-config.test.ts` (3 testes, unitário).
- `tests/integration/exploracao-imoveis.test.ts` (11 testes, banco real).
- `tests/integration/exploracao-imoveis-configuracao.test.ts` (9 testes,
  banco real, mesma técnica de mock de `auth`/`next/cache` de
  `assinatura.test.ts`).
- `tests/e2e/exploracao-imoveis.spec.ts` (10 testes: configuração,
  seção pública, navegação, troca de aba, validação client-side, e as
  6 larguras obrigatórias de responsividade).

## 4. Modelo de configuração por organização

| Campo | Tipo | Default | Observação |
|---|---|---|---|
| `exploreImoveisEnabled` | `Boolean` | `false` | Nasce desligada em toda organização, inclusive as já existentes. |
| `exploreImoveisCategorias` | `String[]` | `[]` | Ordem = ordem das abas. Preservada ao desativar (reativar não perde a seleção). |

Regras aplicadas na própria tela (client-side) e na action (server-side,
nunca confiando só na UI):
- Ativa sem nenhuma categoria marcada → recusado, nada persiste.
- Categoria fora do catálogo (formulário adulterado) → ignorada
  silenciosamente, nunca quebra a gravação das válidas.
- Desativar preserva as categorias já marcadas.

## 5. Consultas e estratégia de desempenho

- Uma consulta `groupBy` por categoria HABILITADA (nunca as 4 por
  padrão). Organização que nunca ligou a funcionalidade paga ZERO
  consultas extra na Home.
- Condomínios: um `groupBy` + um `findMany` (nomes dos ids agrupados) —
  nunca uma consulta por item.
- Cacheado (`unstable_cache`, tag `tagFacetas`, TTL 300s) — mesma
  infraestrutura e mesma tag de `buscarDadosFiltros`, já invalidada
  nos pontos certos de criação/edição/arquivamento de imóvel e de
  catálogo de tipos. Chave de cache inclui as categorias pedidas
  (ordenadas), então "bairros,cidades" e "cidades,bairros" caem na
  MESMA entrada.
- Config cacheada separadamente (tag `tagConfiguracao`), invalidada só
  pela própria action desta fase.

## 6. Migrations

Uma migration aditiva (`20261221041815_fase_146_exploracao_imoveis`):
`ADD COLUMN ... DEFAULT false` e `ADD COLUMN ... DEFAULT ARRAY[]::TEXT[]`.
Sem `NOT NULL` sem default, sem backfill, sem exclusão. Validada em
banco de desenvolvimento e aplicada ao banco de teste antes da suíte
rodar.

## 7. Testes executados e resultados

- TypeScript: limpo.
- ESLint: limpo.
- `npx vitest run`: **232 arquivos / 4108 testes**, limpo (uma rodada
  anterior reportou 16 falhas sob carga de DOIS workers pesados rodando
  ao mesmo tempo — reconfirmado limpo rodando sozinho, consistente com
  contenção de recursos no Postgres de teste, não um bug real).
- `npm run build`: produção, limpo.
- E2E (`exploracao-imoveis.spec.ts`): 10/10, duas vezes seguidas
  (idempotência). Rodado também junto de `contatos-publicos.spec.ts`,
  `configuracoes.spec.ts` e `imoveis.spec.ts` (204/206 — as 2 falhas
  eram de testes PRÉ-EXISTENTES de `configuracoes.spec.ts` sobre o
  editor de cores, nunca os mesmos dois entre uma rodada e outra;
  reconfirmado limpo (75/75) rodando `configuracoes.spec.ts` sozinho —
  flakiness de carga, não regressão desta fase).

## 8. Evidências visuais

Homologação visual real feita via Playwright contra um build de
produção (Turbopack, banco de teste), confirmando:
- Seção some por completo com a funcionalidade desligada.
- Com Bairros + Cidades habilitadas: abas visíveis, aba "Bairros" ativa
  por padrão, chips com contagem real, clique navega para `/imoveis`
  com `bairro=` e `cidade=` juntos na URL.
- Troca de aba muda a categoria ativa (prova de estado real, não dois
  textos coincidentes).
- 320/390/768/1024/1440/1920px: sem overflow horizontal do documento,
  abas e chips continuam visíveis e clicáveis.

## 9. Pendências e limitações reais

- **Bug pré-existente, fora do escopo**: `visibilidadePublica()` não
  filtra `archivedAt` — um imóvel arquivado com `status: AVAILABLE`
  continua na listagem/ficha pública do site inteiro (não só nesta
  seção). Esta fase neutraliza o efeito só na própria contagem/link de
  exploração; a correção estrutural (mudaria o comportamento de TODO
  site público já publicado) fica para uma fase dedicada, com revisão e
  autorização próprias.
- Nenhum chip "filtro ativo" na própria tela `/imoveis` indicando
  "você chegou filtrando por Condomínio X" — a navegação funciona
  corretamente (URL compartilhável, Voltar funciona, acesso direto
  funciona), só não há uma UI de remoção explícita desse filtro
  específico além do que `FiltrosImoveis.tsx` já oferece para os
  demais.
- `Development` não tem cidade/bairro próprios — o rótulo do condomínio
  no site é só o nome (consistente com o exemplo do pedido, que também
  não mostra cidade para condomínios).

## 10. Instruções de utilização

1. `/app/configuracoes` → seção **Exploração de imóveis** → ativar o
   switch, marcar as categorias desejadas, Salvar.
2. A seção "Explore nossos imóveis" aparece na Home pública
   automaticamente, com as categorias habilitadas (e só as que tiverem
   ao menos um imóvel elegível).
3. Clicar num chip leva à listagem filtrada; compartilhável, funciona
   com Voltar e com acesso direto pela URL.

## 11. Commit, push, deploy e homologação

- **Commit**: `f4d9851` (implementação) — enviado para `origin/main`.
- **Deploy**: confirmado pelo proprietário da conta na DigitalOcean.
  Migration aditiva aplicada automaticamente pelo Job de pre-deploy
  (`imob2`), sem intervenção manual.
- **Smoke test pós-deploy**: `/app/configuracoes` confirmado exibindo a
  nova seção "Exploração de imóveis" em produção, sem erro de página.
- **Habilitada exclusivamente na organização Demo** (Boccia/Altiora
  Imóveis), com as 4 categorias marcadas — "Condomínios" simplesmente
  não aparece no site (nenhum imóvel da Boccia está vinculado a um
  Development), confirmando que a regra "categoria vazia não aparece"
  funciona com dado real, não só em teste.
- **Homologação real em produção**, com dados reais da organização
  (não fictícios — a própria carteira da Boccia):
  - Seção "Explore nossos imóveis" visível na Home pública
    (`demo.syntaks.com.br/boccia`), cores do tema da organização
    aplicadas corretamente (aba ativa na cor da marca).
  - 3 abas (Bairros, Cidades, Tipos de imóvel) — "Condomínios" ausente
    corretamente.
  - "Ver todos os 19 bairros" expandiu para 19 chips.
  - Clique em "Brooklin · São Paulo · 2" navegou para
    `/imoveis?bairro=Brooklin&cidade=S%C3%A3o+Paulo` — a página de
    resultados mostrou exatamente **2 imóveis encontrados**, ambos em
    Brooklin, São Paulo, com o campo "Localização" da busca já
    preenchido com "Brooklin".
  - Mobile (390px): sem overflow horizontal, abas empilham/quebram
    corretamente, troca para "Tipos de imóvel" mostrou "Apartamento ·
    14" e "Casa · 6" — números reais da carteira da organização.
  - Nenhum erro de página (`pageerror`) em nenhuma etapa.

**Parecer final: GO.** Implementação, testes (unitários, integração e
e2e), build, deploy e homologação em produção — todos confirmados.
Único item fora do escopo desta fase: o bug pré-existente de
`visibilidadePublica()` não filtrar `archivedAt` (seção 9), registrado
como pendência para uma fase dedicada.
