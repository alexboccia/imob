# 14 — Testes e homologação

## Gates técnicos (suíte inteira do projeto, não só desta fase)

- `npx tsc --noEmit` — limpo.
- `npx eslint src/` — limpo.
- `npx vitest run` — **4024/4024** (suíte completa; 32 novos nesta
  fase: `configuracao.test.ts`, `elegibilidade.test.ts`, `token.test.ts`,
  `aprovacao.test.ts`).
- `npm run build` — build de produção limpo, rotas confirmadas no
  manifest: `/[orgSlug]/validar-imovel/[token]`,
  `/app/validacao-imoveis`, `/app/validacao-imoveis/[id]`,
  `/api/jobs/validacao-imoveis`.
- `npm run test:e2e` (suítes tocadas por esta fase e por fases
  recentes da sessão) — sem regressão, após uma correção necessária
  (ver "Regressão encontrada e corrigida" abaixo).

## Testes unitários (permanentes, rodam em toda execução da suíte)

- Periodicidade: mínimo (30), máximo (180), valores intermediários
  (45, 75, 100, 150), rejeição de 29/181/decimais/NaN/Infinity/strings.
- Lembrete: só 7 ou 15 aceitos.
- Elegibilidade: cálculo da próxima data, referência inicial
  (cadastro vs. ativação da automação), elegível/não-elegível nos
  limites exatos.
- Token: entropia (500 gerações sem colisão), hash determinístico,
  expiração (14 dias), URL pública (domínio próprio vs. padrão vs.
  organização principal sem prefixo).
- Aprovação (`aprovacao.test.ts`): `normalizar` (Decimal/Date/null) e
  `detectarConflitos` (sem divergência, divergência simples e múltipla,
  campo ausente do snapshot, Decimal vs. number equivalentes).

## Verificação funcional contra banco real (scripts descartáveis, não commitados)

Dado que boa parte da lógica (transações, leitura do estado anterior,
consumo atômico) depende de um banco Postgres real, foram escritos
scripts de verificação executados contra o banco de desenvolvimento
local — não mockados, não parte da suíte permanente (ver "Dívida de
teste" abaixo). Todos os cenários abaixo **passaram**, com os dados de
teste removidos ao final de cada execução.

### `solicitarValidacaoManual` (14 cenários)

Imóvel sem proprietário recusado · proprietário sem e-mail recusado ·
lote criado com sucesso · status reflete falha de envio honestamente
(sem `RESEND_API_KEY`) · snapshot captura o preço correto · duplicidade
recusada · **token de uma organização usado contra outra é recusado SEM
consumir o token** (continua válido depois) · resposta aceita com o
token certo · **`Property.price` nunca muda sozinho** · proposta fica
só na Request · **o mesmo token não responde duas vezes** · token
expirado recusado.

### `revisarValidacao` (21 cenários)

Aprovar tudo aplica os campos propostos · aprovar parcialmente só
aplica os campos escolhidos (os demais permanecem) · rejeitar nunca
altera o imóvel · confirmar sem alteração só funciona com
CONFIRMA_TUDO (recusado nos demais casos) · decisão VENDIDO muda
`Property.status` para SOLD · REMOVER_ANUNCIO arquiva (nunca exclui) ·
**conflito de edição concorrente é detectado e a aprovação é recusada,
apontando o campo exato, sem sobrescrever o valor editado manualmente**
· revisar uma solicitação já concluída é recusado.

### Automação (13 cenários) — foi aqui que os dois bugs reais abaixo foram encontrados

Organização com automação desligada não é processada · imóvel antigo
(cadastrado há 2 anos) NÃO fica elegível no instante em que a automação
é ligada (sem disparo em massa) · 31 dias depois (período de 30 dias)
fica elegível e um lote é criado · **rodar o processamento de novo não
cria um segundo lote para o mesmo imóvel** (idempotente) · lembrete é
processado, rotaciona o token, não reenvia duas vezes · solicitação
vencida é marcada como expirada.

## Bugs reais encontrados e corrigidos durante a verificação funcional

Nenhum destes apareceu no `tsc`/lint — só na execução real contra o
banco:

1. **`PropertyValidationBatch` erroneamente dentro de
   `TENANT_SCOPED_MODELS`** — quebrava a própria verificação do token
   (que precisa descobrir a organização ANTES de ter um
   `organizationId`). Corrigido removendo o model da lista, mesma
   exceção de `InviteToken`.
2. **Consulta cross-tenant da automação sem `prismaPlatform`** — "quais
   organizações têm a automação ligada" é, por natureza, uma pergunta
   sobre todas elas; usar `prisma` guardado lançava erro. Corrigido
   trocando para `prismaPlatform` (client já existente para esse
   propósito).
3. **Reprocessamento infinito em falha de envio** — sem
   `RESEND_API_KEY` configurada (ou um provedor fora do ar em
   produção), o status virava `FALHA_ENVIO`, que não bloqueava um novo
   lote na execução seguinte — a automação recriaria um lote a cada
   execução enquanto o envio falhasse. Corrigido adicionando
   `FALHA_ENVIO` a `STATUS_IMPEDEM_NOVO_ENVIO`.

## Homologação visual — ciclo completo de ponta a ponta

Executado via Playwright contra um `next start` isolado (porta própria,
sem interferir no `next dev` do usuário), usando o banco de teste e2e
(organizações/usuários já seedados):

1. Login administrativo (UI real).
2. Configurar periodicidade para 45 dias em `/app/configuracoes` (UI
   real) — persistido.
3. Criar a solicitação para um imóvel real da organização (ver nota
   sobre o bug pré-existente abaixo).
4. Proprietário acessa a página pública pelo link, propõe novo preço
   (R$ 375.000, era R$ 401.000) — **UI real, formulário completo**.
5. Admin vê a pendência em `/app/validacao-imoveis`, abre a revisão —
   **UI real** — e vê a comparação de valores corretamente.
6. Aprova parcialmente (só o campo alterado) — **UI real, botão com
   `onClick`**.
7. Confirmado no banco: `Property.price = 375000`,
   `PropertyValidationRequest.status = ATUALIZADO`,
   `reviewedAt` preenchido.
8. **Confirmado no anúncio público** (`curl` na página pública do
   imóvel): mostra R$ 375.000, não mais R$ 401.000.
9. Confirmado no `ActivityLog`: `validacao_aprovada_campos` com
   `{"priceAntes":"401000","priceDepois":"375000"}`.

Cenários de confirmação sem alteração, rejeição e expiração foram
cobertos pelos scripts funcionais (seção acima), não repetidos aqui via
UI.

## Achado colateral durante a homologação (não é bug desta fase)

O clique real no botão "Solicitar validação ao proprietário"
(`/app/imoveis/[id]`) não disparava nada — nem toast, nem registro no
banco. Investigação levou a um erro de hidratação PRÉ-EXISTENTE
("React error #418") nessa página, que faz o navegador cair no envio
nativo do `<form action={...}>` do React 19, bloqueado pela CSP do
projeto (`form-action 'self'`). **Reproduzido de forma idêntica no
botão "Arquivar"**, que já existia antes desta fase, sem nenhuma
relação com o código da Fase 145 — confirmado isolando temporariamente
as mudanças desta fase em `page.tsx` e testando contra a versão
anterior (mesmo resultado). Ver `16-RELATORIO-FINAL.md` para a
recomendação.

Por isso, o passo 3 do ciclo acima foi exercitado via chamada direta à
mesma função que o botão chama (`solicitarValidacaoManual`) em vez do
clique físico — a lógica de negócio é idêntica e já estava
extensivamente comprovada pelos 14 cenários funcionais.

## Dívida de teste (reconhecida, não escondida)

A verificação funcional acima prova que o comportamento está correto
hoje, mas não impede uma regressão futura silenciosa, porque não roda
automaticamente. Transformar os cenários acima em testes permanentes
exigiria uma de duas abordagens, nenhuma trivial:

- Mockar o Prisma extensivamente (transações, `findFirst` em cadeia) —
  risco real de testar o mock, não o comportamento.
- Testes de integração contra um banco real dentro da suíte (fixture
  própria) — mais fiel, mas exige infraestrutura de teste nova
  (seed dedicado, não os scripts descartáveis usados aqui).

Recomendação: a segunda abordagem, como um item de trabalho futuro
dedicado — não espremida ao final desta fase já muito extensa.
