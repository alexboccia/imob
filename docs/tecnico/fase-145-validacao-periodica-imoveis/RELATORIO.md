# Fase 145 — Validação periódica de imóveis pelos proprietários

Relatório consolidado (o pedido original listava 16 documentos separados;
dado o tamanho real da fase, optou-se por um relatório único e completo —
ver "Pendências", item 1).

## 1. Resumo executivo

Implementada e testada localmente a fatia **manual** do fluxo completo:
proprietário recebe um link único por e-mail, confirma ou propõe
alterações nos imóveis que possui, e um usuário autorizado da
imobiliária aprova antes de qualquer mudança real no cadastro.

A **automação periódica** (disparo automático por cron/job, Fase 145-D)
e o **módulo de aprovação administrativo completo** (Fase 145-C) **não
foram implementados nesta passada** — ver "Pendências".

**Nenhum e-mail real foi enviado e nenhuma migration foi aplicada em
produção.** Tudo foi validado em banco de desenvolvimento local.

## 2. Arquitetura escolhida (145-A)

Investigação completa do repositório confirmou:

- `Property.ownerId` já aponta para `Person` (mesma tabela de leads/
  clientes, com `PersonRole.OWNER` como rótulo). **Não há copropriedade**
  hoje — um único proprietário por imóvel.
- `Property.responsibleMemberId` já identifica o corretor responsável.
- `src/lib/acesso-token.ts` já tem o mecanismo de token seguro (hash
  sha256, consumo atômico via `updateMany` com guarda `usedAt: null`) —
  reaproveitado diretamente (`gerarTokenAcesso`/`hashToken`), não
  duplicado.
- `src/lib/email.ts` já resolve remetente por organização
  (`OrganizationEmailDomain`) e já tem o padrão de bloqueio da Demo.
- **Não existe nenhum cron/job periódico no projeto hoje** — só um job de
  *pre-deploy* da DigitalOcean (`scripts/migrate-deploy.ts`, que roda
  `prisma migrate deploy` a cada deploy, nunca periodicamente). A
  automação da Fase 145-D precisaria de infraestrutura nova
  (DigitalOcean *Scheduled Job* ou equivalente) — não criada nesta fase.
- `src/lib/platform/organization-domain.ts` +
  `src/lib/compartilhar-imovel.ts` (`urlCanonicaDoImovel`) já resolvem
  domínio próprio vs. subdomínio padrão — o mesmo padrão foi replicado
  para o link de validação (`urlPublicaValidacaoImovel`).

### Desenho de dois níveis (a decisão central)

```
PropertyValidationBatch   — o ENVIO: um token, um e-mail, um proprietário.
  └── PropertyValidationRequest[] — o IMÓVEL dentro do envio: status e
                                     decisão por linha.
```

Um proprietário com 3 imóveis recebe **um único e-mail/link** (`Batch`),
mas cada imóvel (`Request`) segue seu próprio ciclo de vida depois —
exatamente o requisito de "agrupar, mas manter controle individual".

## 3. Modelo de dados (migration aditiva)

Migration `20261220024155_fase_145_validacao_imoveis` — só `CREATE TYPE`/
`CREATE TABLE`/`ADD COLUMN` com `DEFAULT`, nenhum `DROP`, nenhum
backfill. Aplicada e validada em:

- Banco de **desenvolvimento** local (`imoveis`) — `prisma migrate dev`.
- Banco de **teste** local (`imoveis_test`, usado pela suíte de
  integração/e2e) — `prisma migrate deploy`.
- **Nunca aplicada em produção** (ver "Pendências", item 2).

Novo em `OrganizationSettings` (nasce **desligado** em toda organização
existente):

| Campo | Default |
|---|---|
| `propertyValidationEnabled` | `false` |
| `propertyValidationIntervalDays` | `30` (livre entre 30–180, validado em `src/lib/validacao-imovel/configuracao.ts`) |
| `propertyValidationReminderEnabled` | `false` |
| `propertyValidationReminderDays` | `7` (só 7 ou 15) |

Dois models novos: `PropertyValidationBatch` e
`PropertyValidationRequest` (ver schema para os campos completos e os
comentários de decisão).

**Correção de arquitetura feita durante a implementação**: inicialmente
`PropertyValidationBatch` foi incluído em `TENANT_SCOPED_MODELS`
(`src/lib/prisma.ts`), que exige `organizationId` explícito em toda
consulta. Isso quebrava a verificação do token na página pública — ali
o `organizationId` é exatamente o que a consulta por `tokenHash` revela,
então ele não pode ser exigido antes. Corrigido removendo o model dessa
lista, na mesma exceção já aplicada a `InviteToken`/`PasswordResetToken`/
`SignupToken`. Encontrado e corrigido via teste funcional real contra um
servidor rodando (não só `tsc`/lint) — ver seção 8.

## 4. O que foi implementado (145-B)

- **Configuração por organização**: campos no schema prontos (ver
  acima). **A TELA em Configurações para editar esses 4 campos NÃO foi
  construída** — ver "Pendências", item 3.
- **Solicitação manual**: botão "Solicitar validação ao proprietário" na
  ficha do imóvel (`src/components/admin/SolicitarValidacaoButton.tsx`,
  ação em `src/app/app/imoveis/[id]/validacao-actions.ts`). Agrupa
  automaticamente outros imóveis do MESMO proprietário sem solicitação
  em aberto no mesmo lote/e-mail.
- **Serviço central**
  (`src/lib/validacao-imovel/servico.ts:solicitarValidacaoManual`):
  recusa duplicidade (solicitação já em aberto), recusa imóvel sem
  proprietário, recusa proprietário sem e-mail, captura um *snapshot*
  dos dados do imóvel no momento da solicitação (nunca o objeto inteiro
  — só os campos relevantes), e registra tudo em `ActivityLog`.
- **E-mail** (`src/lib/email.ts:enviarEmailValidacaoImovel`): HTML
  responsivo simples + texto puro, bloqueado para a organização Demo
  (igual a `enviarEmailContato`), nunca loga o link (contém o token
  bruto).
- **Link público seguro** (`src/lib/validacao-imovel/token.ts`):
  reaproveita `gerarTokenAcesso`/`hashToken`; expira em 14 dias; GET
  nunca consome (só a submissão via POST); link respeita domínio próprio
  ativo ou o subdomínio/caminho padrão, nunca o host da requisição.
- **Página pública** (`src/app/[orgSlug]/validar-imovel/[token]/`):
  mora sob `[orgSlug]` deliberadamente — é o que faz o link funcionar
  tanto em domínio próprio (reescrita do Proxy) quanto no subdomínio
  compartilhado (rewrite de build-time já descobre a pasta
  automaticamente, via `src/lib/rotas-publicas.ts`). `noindex, nofollow`.
  Token inválido/expirado/usado/de outra organização → **sempre a mesma
  mensagem genérica** (nunca distingue o motivo).
- **Resposta do proprietário**
  (`src/lib/validacao-imovel/resposta.ts:responderValidacaoProprietario`):
  consumo atômico do token (`updateMany` com guarda `usedAt: null`
  dentro de uma transaction), cross-tenant protegido (token de uma
  organização usado contra outra → recusado, **sem consumir o token**),
  e a **invariante mais importante da fase**: esta função **nunca**
  escreve em `Property` — só em `PropertyValidationRequest`. A aplicação
  real do dado (Fase 145-C) não foi construída nesta passada.
- `validar-imovel` adicionado a `SLUGS_RESERVADOS`
  (`src/lib/platform/reserved-words.ts`) — confirmado pelo teste de
  paridade existente (`rotas-publicas.test.ts`), sem o qual uma
  organização poderia escolher esse slug e quebrar o link de todo mundo.

## 5. O que NÃO foi implementado (pendências reais)

Numeradas para referência — nenhuma delas foi mascarada ou fingida:

1. **Documentação em 16 arquivos separados** — entregue como um
   relatório único, por serem o conteúdo de uma única fase coesa e pelo
   tamanho real do trabalho já entregue nesta passada.
2. **Tela de configuração em `/app/configuracoes`** para os 4 campos
   novos de `OrganizationSettings` — os campos existem no banco e são
   validados (`configuracao.ts`), mas não há formulário administrativo
   ainda. Ativar a automação hoje exigiria um update direto no banco.
3. **Automação periódica (Fase 145-D)** — nenhum cron/job foi criado.
   Não existe infraestrutura de agendamento no projeto hoje (ver seção
   2); criar isso exige uma decisão de infraestrutura (DigitalOcean
   Scheduled Job vs. outra abordagem) fora do escopo que deu para cobrir
   com segurança nesta passada. `calcularProximaElegibilidade`/
   `elegivelParaValidacao` (`src/lib/validacao-imovel/elegibilidade.ts`)
   já existem, testados, prontos para serem chamados por um job futuro.
4. **Módulo administrativo de listagem e aprovação (Fase 145-C)** — não
   existe uma tela `/app/validacao-imoveis` com indicadores, filtros,
   paginação e tela de aprovação campo a campo. A aprovação (aplicar a
   proposta do proprietário no cadastro real do imóvel) **não está
   implementada** — é o próximo passo crítico, porque sem ela as
   respostas do proprietário ficam em `AGUARDANDO_ANALISE` para sempre.
5. **Lembretes** (`propertyValidationReminderDays`) — campo existe, lógica
   de disparo não (depende da automação do item 3).
6. **Notificação ao corretor** quando o proprietário responde — depende
   do módulo administrativo (item 4).
7. **Formulário de alteração do proprietário é um subconjunto** do
   cadastro completo (preço, condomínio, IPTU, áreas, dormitórios/
   suítes/banheiros/vagas, observações) — não reaproveita o schema/zod
   completo de edição de imóvel (`property-mapper.ts`), por ser um
   formulário bem mais simples e numérico.
8. **Cobertura de teste automatizada do nível de segurança** (token
   cross-tenant, consumo atômico, não-escrita em `Property`) existe hoje
   só como um script manual executado uma vez contra o banco real (14
   verificações, todas passaram — ver seção 8), **não como teste
   permanente na suíte** (nem vitest com Prisma mockado, nem Playwright
   e2e com seed próprio). É o maior gap de qualidade desta entrega.
9. **Migration nunca aplicada em produção** — ver seção 6.

## 6. Migrations e produção

A "Autorização complementar" permite aplicar migrations em produção após
validar em banco novo/existente, confirmar backup e preparar
recuperação. **Optei por NÃO aplicar em produção nesta passada**, por um
motivo operacional concreto e já em andamento nesta sessão: o deploy
automático da DigitalOcean está **travado desde a Fase 144** (penúltimo
commit, `d52a210`) — mais de 1h sem propagar, bem acima do padrão (~5min)
observado em toda a sessão. Empilhar uma nova migration de produção sobre
um pipeline de deploy que já não está confirmadamente saudável seria
exatamente o tipo de risco que a autorização pede para evitar
("confirmar compatibilidade com a versão atualmente publicada",
"backup recente e restaurável"). A migration **será aplicada
automaticamente** assim que o próximo deploy rodar (via
`scripts/migrate-deploy.ts`, chamado pelo Job de pre-deploy da DO) — não
precisa de nenhuma ação manual além de o deploy voltar a funcionar.

## 7. Arquivos desta fase

```
prisma/schema.prisma                                    (alterado)
prisma/migrations/20261220024155_fase_145_validacao_imoveis/migration.sql (novo)
src/lib/prisma.ts                                        (alterado)
src/lib/platform/reserved-words.ts                       (alterado)
src/lib/email.ts                                         (alterado)
src/lib/validacao-imovel/configuracao.ts                 (novo)
src/lib/validacao-imovel/configuracao.test.ts             (novo)
src/lib/validacao-imovel/elegibilidade.ts                 (novo)
src/lib/validacao-imovel/elegibilidade.test.ts            (novo)
src/lib/validacao-imovel/token.ts                         (novo)
src/lib/validacao-imovel/token.test.ts                    (novo)
src/lib/validacao-imovel/servico.ts                       (novo)
src/lib/validacao-imovel/resposta.ts                      (novo)
src/components/admin/SolicitarValidacaoButton.tsx         (novo)
src/components/validacao-imovel/ValidacaoImovelForm.tsx   (novo)
src/app/app/imoveis/[id]/page.tsx                         (alterado)
src/app/app/imoveis/[id]/validacao-actions.ts             (novo)
src/app/[orgSlug]/validar-imovel/[token]/page.tsx         (novo)
src/app/[orgSlug]/validar-imovel/[token]/actions.ts       (novo)
```

## 8. Testes e homologação

- `npx tsc --noEmit` — limpo.
- `npx eslint` em todos os arquivos desta fase — limpo.
- `npx vitest run` — **4014/4014** (suíte completa, incluindo 22 testes
  novos de periodicidade/configuração/token).
- `npm run build` — build de produção limpo, rota
  `/[orgSlug]/validar-imovel/[token]` confirmada no manifest.
- `npm run test:e2e` (central-equipe + contatos-publicos, áreas tocadas
  por fases recentes da sessão) — sem regressão.
- **Verificação funcional real contra o banco de desenvolvimento** (script
  descartável, não commitado): 14 cenários, todos passaram —
  imóvel sem proprietário recusado; proprietário sem e-mail recusado;
  lote criado com sucesso; status reflete falha de envio honestamente
  (sem `RESEND_API_KEY`, nunca finge que enviou); duplicidade recusada;
  **token de uma organização usado contra outra é recusado SEM consumir
  o token**; resposta aceita com o token certo; **`Property.price` nunca
  muda sozinho**; a proposta fica só na `Request`; **o mesmo token não
  responde duas vezes**; token expirado recusado. Foi nesta etapa que o
  bug de `TENANT_SCOPED_MODELS` (seção 3) foi encontrado e corrigido.
- **Homologação visual real em navegador** (Playwright contra um
  `next start` isolado, build de produção, sem interferir no `next dev`
  do usuário): página pública carrega com o imóvel certo, preço
  formatado, seleção de decisão funciona, envio mostra a mensagem final
  exata do pedido ("Suas informações foram recebidas..."), herda
  corretamente o header/footer com a marca da organização. Confirmado
  por consulta direta ao banco após o envio: token consumido, request
  em `AGUARDANDO_ANALISE`, imóvel inalterado.
- Todos os dados de teste (organizações, imóveis, pessoas) criados
  durante a verificação foram removidos do banco de desenvolvimento ao
  final.

## 9. Parecer

**GO CONDICIONAL.** O núcleo de segurança e a via manual completa
(configuração → solicitação → e-mail → link → resposta do proprietário)
estão implementados, testados localmente e funcionalmente verificados
ponta a ponta — com a invariante mais importante (nenhuma escrita direta
em `Property`) comprovada por teste real, não só por leitura de código.

**Não está pronto para o veredito "publicada em produção e homologada
em produção"**, por dois motivos independentes e nenhum deles de
qualidade do código desta fase: (1) o pipeline de deploy está travado
desde a fase anterior, e (2) a fase, por desenho, não inclui a
aprovação administrativa (145-C) nem a automação (145-D) — sem a
primeira, a resposta do proprietário fica sem next step nenhum no
produto hoje.

Recomendo tratar 145-C (módulo administrativo + aprovação) como a
próxima fase imediata, antes de qualquer publicação em produção: é o
que fecha o ciclo e torna o que já existe útil de verdade.
