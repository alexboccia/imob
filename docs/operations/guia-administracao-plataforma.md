# Guia — Administração da plataforma Syntaks

Guia prático de "como eu administro este sistema no dia a dia". Para
procedimentos de emergência (incidente, rollback, rotação de secret,
restauração de banco/mídia), ver os outros runbooks desta pasta — este
documento é o ponto de partida, não os substitui.

## 1. As três áreas do sistema

O mesmo código Next.js serve três coisas diferentes, decididas pelo
hostname da requisição (ver `src/proxy.ts`):

| Área | Para quem | Host |
|---|---|---|
| **Site institucional** | Visitante avaliando contratar o Syntaks | `syntaks.com.br` (e `www.`) |
| **App de uma organização** | Equipe de uma imobiliária cliente | domínio próprio dela, ou `demo.syntaks.com.br/<slug>` |
| **Platform Admin** | Você / equipe interna do Syntaks | `demo.syntaks.com.br/platform/*` |

`demo.syntaks.com.br` é hoje o host canônico da aplicação
(`NEXT_PUBLIC_SITE_URL`) — é onde moram as rotas `/platform/*` e onde
qualquer organização sem domínio próprio é acessada via `/<slug>`.

## 2. Login

- **Platform Admin** (você): `https://demo.syntaks.com.br/platform/login`
  — sistema de autenticação **totalmente separado** do login de
  organização (tabela `PlatformOperator`, rate limit mais rígido: 3
  tentativas). Não existe "entrar como organização" a partir daqui —
  Platform Admin só vê/edita dados da organização por fora, nunca entra
  no painel dela como se fosse ela.
- **App de uma organização**: `https://<domínio-da-organização>/app/login`
  (ou `https://demo.syntaks.com.br/<slug>/app/login` se ela não tiver
  domínio próprio ainda).

## 3. O que dá para fazer no Platform Admin

### Organizações (`/platform/organizations`)

- Listar, buscar e filtrar por status/plano (organizações demo ficam
  ocultas por padrão).
- **Criar uma organização nova** (`/platform/organizations/nova`): nome,
  slug, plano inicial, nome/e-mail do primeiro usuário OWNER (CNPJ
  opcional). Isso já cria o convite e dispara e-mail; se o envio falhar,
  a tela mostra o link do convite pra você copiar e mandar manualmente.
- Na página de uma organização:
  - **Ativar/Suspender** — suspender nunca apaga dado, só bloqueia
    acesso.
  - **Trocar o plano** — tem proteção: recusa a troca se o uso atual
    (imóveis/usuários/clientes) já estourar o limite do plano novo.
  - **Trial**: ver dias restantes e **estender** (por número de dias ou
    até uma data).
  - **Overrides comerciais** por organização: preço mensal customizado e
    limites individuais (imóveis, fotos por imóvel, usuários, clientes
    CRM) — cada um "Padrão", "Ilimitado" ou um número específico.
    Sobrevivem a troca de plano.
  - **Domínios**: adicionar/remover domínio customizado ou subdomínio,
    e marcar o status (pendente/verificado/ativo/falhou) manualmente —
    **é um processo manual**, nada aqui mexe em DNS/certificado de
    verdade (isso você faz fora, na DigitalOcean/Cloudflare/registro.br,
    como fizemos para `syntaks.com.br`).
  - **Domínio de e-mail transacional**: mesma lógica manual, pra
    organizações no plano que inclui esse módulo.
  - **Reenviar convite** do OWNER, se ele ainda não aceitou.
  - **Excluir organização** (zona de risco): permanente, pede digitar o
    slug exato pra confirmar. Apaga todo o dado da organização em
    transação, mas nunca apaga a conta `User` em si (só o vínculo). Cria
    uma tarefa de limpeza de mídia (ver "Limpeza de storage" abaixo).

### Planos (`/platform/plans`)

Um "Plano" é um molde de preço + limites que uma organização usa. Dá
pra criar e editar: nome, descrição comercial, preço mensal, se é trial
(e por quantos dias), se está ativo (disponível pra novas organizações)
e os 4 limites (imóveis, fotos por imóvel, usuários, clientes CRM —
vazio = ilimitado). **Atenção**: editar um plano existente afeta na
hora todas as organizações nele (exceto as que têm override próprio).

### Operadores (`/platform/operators`)

Contas da equipe interna do Syntaks (não confundir com usuário de
organização). Dá pra criar um operador novo (nome/e-mail/senha direto,
sem convite) e ativar/desativar qualquer um — menos a si mesmo, pra
nunca ficar todo mundo trancado de fora.

### Configurações (`/platform/configuracoes`)

Só uma coisa: o **contato oficial de suporte do produto** (telefone/
WhatsApp + horário de atendimento), mostrado pros clientes como "fale
com o Syntaks". Não confundir com o telefone comercial de cada
imobiliária, que é configurado por ela em `/app/configuracoes`.

### Auditoria (`/platform/audit`)

Log somente-leitura de tudo que um operador faz nas telas acima
(mudança de plano, suspensão, override, domínio, exclusão, etc.), com
quem fez, quando, e um resumo "antes → depois". Filtrável por tipo de
ação, por operador, e com busca livre.

### Limpeza de storage (`/platform/storage-cleanup`)

Depois que uma organização é excluída, a mídia dela no R2 (Cloudflare)
fica retida por **30 dias** antes de poder ser apagada de verdade —
essa tela lista essas tarefas pendentes. Tem um botão de
"pré-visualizar" (lista os arquivos e o tamanho, sem apagar nada) e um
de "apagar definitivamente" (só habilita depois dos 30 dias, pede
digitar o slug pra confirmar). Nunca é automático.

## 4. O que a própria imobiliária administra em `/app`

Cada organização administra o próprio dia a dia sozinha, sem você
precisar entrar: imóveis, clientes, pipeline de negociação, agenda,
comissões, usuários da equipe, site público (logo/cores), e o telefone/
WhatsApp comercial dela (`/app/configuracoes`). Você só entra nisso via
Platform Admin se precisar investigar algo pontualmente.

## 5. Deploy e domínio — coisas que já tropeçamos nesta sessão

- O deploy em produção (DigitalOcean App Platform) é automático a cada
  push em `main` — não precisa clicar em nada, normalmente.
- **Exceção**: variáveis de ambiente `NEXT_PUBLIC_*` são embutidas no
  build. Adicionar ou mudar uma delas **não dispara rebuild sozinho** —
  precisa ir em **Actions → Force Rebuild and Deploy** manualmente no
  painel da DO depois de salvar a variável.
- Domínio apex (`syntaks.com.br`) e `www.syntaks.com.br` são **duas
  entradas separadas** no app da DigitalOcean — ter uma configurada não
  configura a outra automaticamente.
- Propagação de deploy ou de DNS pode levar alguns minutos; se parecer
  travado, confira primeiro a aba de Activity/Build Logs da DO antes de
  mexer em qualquer coisa.
- Para detalhe completo do pipeline de deploy, migrations e checklist de
  variáveis críticas: `docs/operations/deployment-runbook.md`.

## 6. Se algo der errado

| Situação | Para onde ir |
|---|---|
| Site/painel fora do ar, erro em produção | `docs/operations/incident-response.md` |
| Precisa reverter um deploy ruim | `docs/operations/rollback-runbook.md` |
| Secret vazou ou precisa trocar senha/chave | `docs/operations/secrets-rotation.md` |
| Perdeu dado do banco, precisa restaurar | `docs/operations/database-restore-runbook.md` |
| Perdeu mídia (fotos) no R2, precisa restaurar | `docs/operations/r2-restore-runbook.md` |
| Lista completa de variáveis de ambiente | `.env.example` (comentado) |
