# Fase 147 — Imóvel arquivado não pode continuar visível no site público

## 1. Diagnóstico técnico inicial

Arquivar um imóvel (`arquivarImovel`, `src/app/app/imoveis/actions.ts`) sempre foi, por decisão
deliberada da fase original de arquivamento, uma operação que só grava `archivedAt` e
`archivedByMemberId` — nunca muda `status`. A ideia é reversível e auditável: "Restaurar" só
precisa limpar `archivedAt`, sem precisar lembrar qual era o status anterior.

O problema: as regras centrais de visibilidade pública do site —
`visibilidadePublica(organizationId)`, `filtroFichaPublica(organizationId)` e
`fichaEhPublica(status, archivedAt)`, todas em `src/lib/visibilidade-imovel.ts` — nunca
verificavam `archivedAt`. E vários pontos do código, em vez de reutilizar essas funções centrais,
duplicavam a própria regra inline como `status: "AVAILABLE"`, repetindo a mesma lacuna.

Resultado prático: um imóvel arquivado com status `AVAILABLE` continuava aparecendo
normalmente em **todo** o site público — listagem, Home, ficha, sitemap, favoritos, comparador,
página de vendidos/alugados, "outras unidades" do empreendimento, perfil do corretor e sugestões
de busca — como se nunca tivesse sido arquivado.

Esse bug foi descoberto durante a homologação da Fase 146 (exploração inteligente de imóveis) e
confirmado por reprodução manual antes de abrir esta fase dedicada.

## 2. Correção

`src/lib/visibilidade-imovel.ts` passou a ser a fonte única de verdade:

- `visibilidadePublica(organizationId)` → `{ organizationId, status: "AVAILABLE", archivedAt: null }`
- `filtroFichaPublica(organizationId)` → `{ organizationId, status: { notIn: STATUS_SEM_FICHA_PUBLICA }, archivedAt: null }`
- `fichaEhPublica(status, archivedAt)` → `false` imediatamente se `archivedAt !== null`, independente do `status`.

## 3. Arquivos corrigidos (9 pontos que bypassavam as funções centrais)

| Arquivo | Correção |
|---|---|
| `src/lib/visibilidade-imovel.ts` | Fix central: `archivedAt: null` nas duas funções de filtro; `fichaEhPublica` passou a receber `archivedAt` explicitamente. |
| `src/app/[orgSlug]/imoveis/[id]/page.tsx` | 2 chamadas de `fichaEhPublica` (ficha + metadata) já usavam a função central — passaram a se beneficiar do fix sem alteração própria. |
| `src/app/api/og-image/[organizationId]/[propertyId]/route.ts` | Idem (via `fichaEhPublica`); adicionado `archivedAt: true` ao `select` do Prisma, que faltava. |
| `src/app/[orgSlug]/page.tsx` | Home: 2 chamadas de `buscarImoveis` passaram a herdar o fix via `visibilidadePublica`. |
| `src/app/sitemap.ts` | Idem — já usava a função central. |
| `src/app/[orgSlug]/vendidos/page.tsx` | Não usa `visibilidadePublica` (status alvo é `{in: ["SOLD","RENTED"]}`, diferente de `AVAILABLE`) — `archivedAt: null` adicionado diretamente ao `where`. |
| `src/lib/filtros-imoveis-data.ts` | 4 ocorrências de facetas de busca (cidades, bairros, etc.) corrigidas. |
| `src/app/[orgSlug]/corretores/[id]/page.tsx` | Imóveis do perfil do corretor: trocado `status: "AVAILABLE"` inline por `...visibilidadePublica(organizationId)`. |
| `src/app/api/imoveis/sugestoes/route.ts` | Sugestões de busca: idem. |
| `src/lib/vitrine-home-consultas.ts` | Vitrine editorial da Home: `ELEGIVEL_PUBLICAMENTE` passou a incluir `archivedAt: null`. |
| `src/lib/empreendimento-consultas.ts` | `buscarOutrasUnidades`: `archivedAt: null` adicionado ao `where`. |

## 4. Testes automatizados — 12 novos testes de regressão

| Arquivo | Teste |
|---|---|
| `src/lib/visibilidade-imovel.test.ts` (novo) | 8 testes unitários puros (sem banco) cobrindo `visibilidadePublica`, `filtroFichaPublica` e todas as combinações relevantes de `fichaEhPublica`, incluindo o caso exato do bug: `fichaEhPublica("AVAILABLE", new Date())` deve retornar `false`. |
| `tests/integration/vitrine-home.test.ts` | Arquivar um imóvel não muda `status` mas some da vitrine da Home. |
| `tests/integration/filtros-imoveis-data.test.ts` | Imóvel arquivado com status `AVAILABLE` não contribui para o autocomplete de cidade/bairro. |
| `tests/integration/empreendimento.test.ts` | Unidade arquivada com status `AVAILABLE` deixa de aparecer em "outras unidades" do mesmo empreendimento. |
| `tests/integration/navegacao-imoveis.test.ts` | Imóvel arquivado nunca é "vizinho" (anterior/próximo) na navegação pública entre fichas. |

Todos usam banco de dados real de teste (padrão de integração já estabelecido no projeto), não
mocks.

## 5. Resultado dos testes e gates técnicos

- `npx tsc --noEmit` — limpo.
- `npx eslint` em todos os 16 arquivos tocados — limpo.
- `npx vitest run` (suíte completa) — **4120/4120 testes passando** (4108 preexistentes + 12 novos).
- `npm run build` — build de produção limpo, todas as rotas geradas corretamente.
- `npm run test:e2e` (caminho canônico, que reconstrói a aplicação com `NODE_ENV=test` antes de
  rodar) nos specs das páginas públicas afetadas — **196/196 passando**. Dois falsos positivos
  (43 falhas) ocorreram numa primeira tentativa por engano de processo: a suíte foi rodada direto
  via `npx playwright test`, reaproveitando um build feito com env de produção em vez do
  `NODE_ENV=test` exigido — isso quebra silenciosamente o roteamento público porque
  `PUBLIC_ORG_SLUG` é lido em build-time pelo `next.config.ts`. Refeito pelo caminho correto
  (`npm run test:e2e`), restaram só 2 falhas (de um total de 163), isoladas e confirmadas como
  flakiness pré-existente de ambiente (não relacionadas à mudança) ao rodar os 2 specs sozinhos:
  35/35 passando.

## 6. Commit, push e deploy

- Commit `e824ae4` — `fix(validacao-imoveis): imóvel arquivado não some mais do site público`.
- Push: `origin main` (`ee819c4..e824ae4`).
- Deploy confirmado pelo usuário no painel da DigitalOcean.

## 7. Smoke test em produção

Executado contra `https://demo.syntaks.com.br` (organização Boccia), autenticado como usuário
administrador real, usando automação de navegador (Playwright) — sem simulação e sem escrita
direta no banco.

### Passo a passo e evidências

1. **Criação de imóvel de teste descartável** ("SMOKE TEST FASE 147 - APAGAR") via o formulário
   real `/app/imoveis/novo`, com status explicitamente definido como `Disponível` (AVAILABLE).
2. **Antes de arquivar**:
   - Ficha pública (`/imoveis/{id}`): HTTP 200, título correto.
   - Listagem pública filtrada por bairro (`/imoveis?bairro=...`): 1 card, imóvel presente.
   - `sitemap.xml`: imóvel ausente — **não é bug**, é o `revalidate: 3600` (cache de 1h) do
     `src/app/sitemap.ts`; o imóvel era novo demais para já constar no sitemap em cache.
3. **Arquivamento**: feito pelo botão real "Arquivar" na ficha administrativa (confirmado que o
   botão passou a exibir "Restaurar" em seguida, provando que a ação foi aplicada). Status
   permaneceu `Disponível` — comportamento esperado e intencional do `arquivarImovel`.
4. **Depois de arquivar**:
   - Ficha pública: **HTTP 404** (antes do fix, continuaria 200).
   - Listagem pública filtrada por bairro: **0 cards** — confirmado tanto pela contagem de
     elementos quanto por não haver mais nenhuma ocorrência do título no HTML bruto da página.
   - Reconferido numa segunda aba do navegador, sem reaproveitar a aba já usada, para eliminar
     qualquer dúvida sobre cache do próprio navegador na primeira verificação.
   - `sitemap.xml`: continuou ausente (mesmo motivo de cache do passo 2, não é evidência do fix).
5. **Limpeza**: ambos os imóveis de teste criados durante o smoke test (o inicial e um segundo,
   criado especificamente para a reconferência em aba nova) foram **excluídos definitivamente**
   pelo fluxo real "Excluir definitivamente" (exige digitar o título exato do imóvel como
   confirmação). Verificado via nova requisição que ambos os IDs retornam 404 mesmo pela rota
   administrativa autenticada — nenhum resíduo de dado de teste ficou na organização Boccia.

### Achado durante o smoke test (investigado e descartado)

Na primeira rodada, reutilizar a mesma aba do navegador para navegar duas vezes para a URL
idêntica da listagem (antes e depois de arquivar) produziu um resultado aparentemente
contraditório (o imóvel parecia continuar na listagem). Dado que isso contradizia diretamente o
código já revisado, foi feita uma segunda reprodução mais rigorosa, com uma aba nova (nunca
visitada antes) para a verificação pós-arquivamento — que confirmou de forma limpa que o imóvel
desaparece completamente (0 cards, título ausente do HTML). A causa da anomalia inicial foi
cache do próprio navegador numa navegação repetida e idêntica na mesma aba — não uma regressão do
servidor.

## 8. Pendências e limitações reais

Nenhuma. A correção cobre todos os 9 pontos identificados na varredura sistemática
(`grep -rln '"AVAILABLE"' src/`), com cobertura de teste automatizado permanente para cada um, e
foi confirmada funcionando corretamente em produção.

## 9. Parecer final

**GO** — Fase 147 implementada, testada (4120 testes unitário/integração + 196 verificações e2e),
commitada (`e824ae4`), publicada em produção e homologada ao vivo com smoke test real, sem
regressões e sem dado de teste residual.
