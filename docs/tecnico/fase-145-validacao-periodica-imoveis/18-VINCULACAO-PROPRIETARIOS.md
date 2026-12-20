# 18 — Vinculação de proprietários (Fase 145.1, continuação de 00-17)

Este documento REGISTRA, sem substituir nada anterior: os arquivos 00 a
17 continuam válidos como histórico das decisões e da estabilização
anteriores. Aqui está exclusivamente a Fase 145.1.

## 1. O bloqueador real, encontrado em homologação de produção

Ao tentar concluir o smoke test em produção da Fase 145 (commit
`4219651`), nenhum imóvel real da organização Demo tinha um
proprietário vinculado, e **nenhuma tela do produto jamais escrevia em
`Property.ownerId`** — só o seed de testes e2e e os fixtures de
integração. Buscado em todo `ImovelForm`, na ficha de clientes e em
qualquer Server Action do projeto: zero ocorrências de `ownerId` fora
de `src/lib/validacao-imovel/`, `src/app/[orgSlug]/validar-imovel/` e
`prisma/seed-e2e.ts`.

Consequência prática: toda a engenharia da Fase 145 (segurança de
tokens, isolamento multi-tenant, aprovação administrativa, automação)
estava correta e testada, mas **nenhum cliente real conseguiria usar a
funcionalidade**, porque faltava o primeiro passo — dizer ao sistema
quem é o proprietário de cada imóvel.

## 2. Decisão de modelo de dados

`PersonRole.OWNER` já existia no enum desde antes desta fase, e já era
selecionável em `CriarClienteForm.tsx` (rótulo "Proprietário") — só
nunca tinha sido usado para vincular ninguém a um imóvel. Nenhuma
migration foi necessária.

A vinculação em si (`Property.ownerId`) é **independente** do papel
`OWNER` em `Person.roles`: uma pessoa pode ser dona de um imóvel sem
ostentar o rótulo "Proprietário" (ex.: um "Cliente" comum que também
por acaso possui um imóvel anunciado pela imobiliária), e vice-versa.
Nenhum cadastro paralelo de proprietários foi criado.

`ownerId` continua representando **um único proprietário por imóvel**
(mesma limitação de antes — o schema nunca teve uma tabela de
copropriedade). Documentado como limitação conhecida, não resolvida
nesta fase.

## 3. Interface implementada

**`/app/imoveis/[id]`** — nova seção "Proprietário" (8º item da barra
de navegação horizontal, depois de "Fotos e mídia"), com um card que:

- Sem proprietário: mostra `EstadoVazio` + formulário de vinculação
  (Combobox pesquisável por nome/e-mail/telefone, mesmo padrão de
  `RelacionarImovelForm.tsx`, só na direção oposta — ficha do IMÓVEL
  escolhendo uma PESSOA).
- Com proprietário: avatar com iniciais, nome, e-mail, telefone (com
  link de WhatsApp quando aplicável), data da última validação
  CONCLUÍDA (quando houver), botões "Alterar proprietário" e "Remover
  vínculo", e o botão "Solicitar validação ao proprietário" — que
  **migrou do cabeçalho da página para dentro deste card** (só faz
  sentido existir quando há alguém pra quem solicitar).
- Proprietário sem e-mail: em vez do botão de solicitar, uma orientação
  para atualizar o cadastro primeiro.
- "Não encontrou a pessoa?": link direto para `/app/clientes`, reusando
  o fluxo de cadastro já existente (papel "Proprietário" já disponível
  lá desde antes desta fase).

**`/app/imoveis/novo`** — seção "Proprietário" só informativa (vincular
exige um `propertyId` que ainda não existe antes do primeiro save).

## 4. Por que o card tem FORMS PRÓPRIOS, fora do `<form>` grande

Mesma razão documentada na Fase 145 (arquivo 17): `<form>` dentro de
`<form>` é HTML inválido e quebra hidratação. O card de Proprietário
tem até três `<form>` próprios (vincular, desvincular, solicitar
validação) — por isso vive FISICAMENTE depois de `</ImovelForm>` na
página, nunca dentro dele, e por isso seu item na barra de navegação é
o ÚLTIMO (`imovel-navegacao.ts`): a ordem física na página precisa
bater com a ordem dos pills, senão clicar neles rolaria pra um lugar
fora de sequência.

## 5. Regra de negócio: troca de proprietário cancela solicitação em aberto

Ao vincular um proprietário DIFERENTE do atual (troca, não a primeira
vinculação nem repetir o mesmo), qualquer `PropertyValidationRequest`
do imóvel em status que `STATUS_IMPEDEM_NOVO_ENVIO` (AGUARDANDO_ENVIO/
AGUARDANDO_PROPRIETARIO/AGUARDANDO_ANALISE/FALHA_ENVIO) é movida para
`CANCELADO`, na MESMA transação que atualiza `ownerId` e grava o
`ActivityLog`. O mesmo vale para desvincular.

Isso fecha o acesso do proprietário anterior sozinho: o token de
validação é por LOTE (`PropertyValidationBatch`, pode cobrir vários
imóveis do mesmo dono), então "revogar o token" não seria certo —
outros imóveis do mesmo lote, ainda do dono antigo, continuam válidos.
`responderValidacaoProprietario` (resposta.ts) só aceita um
`requestId` com `status: "AGUARDANDO_PROPRIETARIO"` — uma vez
`CANCELADO`, a mesma mensagem genérica de "link inválido" se aplica
(nunca revela a um atacante, nem ao dono antigo, que o cancelamento
aconteceu).

**Histórico CONCLUÍDO (`CONFIRMADO`/`ATUALIZADO`) nunca é cancelado** —
só os status "em aberto" participam dessa limpeza.

## 6. Dois bugs reais encontrados durante esta fase (nenhum por tsc/lint)

1. **O bloqueador em si** (seção 1) — encontrado só porque o smoke
   test em produção tentou exercitar o fluxo de ponta a ponta com um
   imóvel real, não um fixture de teste já preparado com `ownerId`.
2. **Bug visual de layout**: o formulário de vinculação, copiado do
   padrão de `RelacionarImovelForm.tsx` (`flex sm:flex-row` sem
   `flex-wrap`), colapsava o campo de busca para ~44px de largura em
   telas largas — o parágrafo "Não encontrou? Cadastre um novo
   cliente" (sempre visível, com `sm:basis-full`) competia por espaço
   na mesma linha sem poder quebrar. Diferença do original: lá, o
   único elemento com `basis-full` é um Alert de erro, condicional —
   nunca ocupa espaço no caminho feliz. Aqui a dica é permanente.
   Corrigido adicionando `flex-wrap` ao formulário. Encontrado só por
   screenshot real em 1440px — nem tsc, nem eslint, nem os testes
   (que não afirmam nada sobre largura visual) pegariam isto.

## 7. Testes permanentes

- `tests/integration/validacao-imoveis-vinculo-proprietario.test.ts`
  (13 testes, banco real `imoveis_test`): vincular pela primeira vez,
  vincular a mesma pessoa (no-op), trocar (cancela solicitação aberta),
  histórico concluído preservado, proprietário anterior perde acesso
  via token (prova ponta a ponta contra `responderValidacaoProprietario`
  de verdade), desvincular (preserva o cadastro da pessoa), desvincular
  cancela solicitação aberta, desvincular sem proprietário é recusado,
  cross-tenant (pessoa de outra org, imóvel de outra org), pessoa
  arquivada recusada, proprietário sem e-mail é PERMITIDO (a exigência
  de e-mail é só na hora de solicitar validação, não na vinculação),
  imóvel inexistente é recusado.
- `tests/e2e/vinculo-proprietario.spec.ts` (1 teste, fixture dedicada
  `imovelVinculoProprietarioOrgA`, sem owner preset): vincular, alterar
  (abre e cancela sem mudar nada), desvincular — tudo pela interface
  real, com a mesma prova estrutural de "nenhum `<form>` aninhado" já
  usada em `hidratacao-ficha-imovel.spec.ts`. Deliberadamente NÃO
  duplica a prova de "troca cancela solicitação" (já coberta, de forma
  mais direta, pelo teste de integração) — evita esse spec mexer no
  `ownerId` de `imovelValidacaoOrgA`, fixture compartilhada com outro
  spec, o que seria um risco real de corrida entre workers do
  Playwright.
- `tests/e2e/hidratacao-ficha-imovel.spec.ts` (Fase 145, pré-existente)
  continua passando sem alteração: o botão "Solicitar validação ao
  proprietário" migrou de lugar na página, mas seu nome acessível
  (`getByRole("button", { name: ... })`) não mudou.

## 8. Gates executados

- TypeScript: limpo.
- ESLint: limpo.
- `npx vitest run`: suíte completa, incluindo os 13 testes novos.
- E2E: lote de 79 testes (vínculo de proprietário + hidratação + logs
  de auditoria + relacionar imóvel/cliente + estrutura/responsividade
  de Imóveis) — **79/79 duas vezes seguidas**, confirmando também que o
  seed segue idempotente com o fixture novo.
- `npm run build`: produção, limpo.
- Homologação visual real (Playwright contra build de produção,
  banco de teste): desktop 1440px (vazio, vinculado, dropdown aberto)
  e mobile 390px (vinculado) — encontrou e corrigiu o bug da seção 6.2
  antes de ser aprovado.

## 9. Pendências conhecidas, não resolvidas nesta fase

- Um imóvel continua aceitando só UM proprietário (sem copropriedade).
- Nenhuma paginação/busca no servidor para a lista de pessoas do
  Combobox — mesma limitação já aceita em `RelacionarImovelForm.tsx`
  (dataset pequeno por organização); se uma organização crescer muito,
  valeria revisitar os dois ao mesmo tempo.
- O Scheduled Job da automação (Fase 145-D) e a confirmação do deploy
  em produção continuam como descrito no arquivo 17 — fora do escopo
  desta fase, que tratou exclusivamente do bloqueador de vinculação.
