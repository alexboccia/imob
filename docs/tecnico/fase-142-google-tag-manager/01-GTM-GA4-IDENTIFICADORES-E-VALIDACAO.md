# Fase 142 — Google Tag Manager e Google Analytics 4 no site institucional

Status: implementado e validado localmente, **sem commit/push/deploy** —
aguardando aprovação explícita do usuário para publicação (ver seção 9).

## 1. Decisão de ativação

Autorizada pelo usuário em 2026-12-17, substituindo a restrição anterior
("não ativar o Google Analytics nesta etapa"):

- Google Analytics 4 **ativo** dentro do contêiner GTM.
- Bloqueio integral do GTM antes do consentimento analítico, **mantido**.
- Google Consent Mode v2, **mantido**.
- Revogação automática + limpeza de cookies, **mantido**.
- Documentação jurídica (Política de Cookies e de Privacidade)
  atualizada para refletir a integração como realidade atual, não mais
  como hipótese futura.
- Fora de escopo nesta etapa (restrição explícita do usuário): novos
  eventos comerciais, publicidade/remarketing, Google Signals, qualquer
  mudança na configuração do Sentry.

## 2. Identificadores oficiais

| Item | Valor |
|---|---|
| Google Tag Manager (contêiner atual) | `GTM-NL4KPPQC` |
| Google Tag Manager (contêiner anterior, **substituído** — ver seção 13) | `GTM-5W39Q2G3` |
| Google Analytics 4 (measurement ID) | `G-QTD7L31DLY` |
| ID do fluxo (stream) | `16573668816` |
| Site | `https://syntaks.com.br` |

Atualizado em 2026-12-17: GA4 e fluxo **não mudaram**, só o contêiner
GTM — a nova conta GTM está vinculada a `contato@syntaks.com.br` (conta
institucional própria), substituindo a conta onde o contêiner anterior
vivia. Todas as referências ativas no código (`GoogleTagManager.tsx`) e
nesta documentação foram atualizadas pro novo ID.

## 3. Arquitetura implementada

- `src/components/institucional/GoogleTagManager.tsx`: só monta a tag do
  GTM quando `useConsentimento()` retorna um registro válido com
  `categorias.analiticos === true`. Nunca monta durante SSR (`registro`
  é `undefined` até a primeira checagem no cliente), nunca com
  consentimento ausente/expirado/inválido/corrompido (todos esses casos
  já retornam `null` em `lerConsentimento`, ver `cookie-consent.ts`).
- Montado em `src/app/institucional/layout.tsx` — **só** no site
  institucional. Confirmado por `grep` (nenhum outro arquivo importa o
  componente ou referencia o ID do contêiner) **e** por teste real em
  runtime visitando `/app/login` e `/platform/login`: zero requisição ao
  Google, zero `<script id="gtm-script">` no DOM em ambas.
- **Google Consent Mode v2** (`src/lib/analytics-consent-mode.ts`):
  - `pushConsentDefault()` roda incondicionalmente assim que o site
    carrega (`GerenciadorCookies.tsx`, sempre montado), sinalizando
    `analytics_storage: denied` por padrão — antes de qualquer decisão
    do visitante. Não carrega script nenhum nem envia requisição nenhuma
    por si só (é só uma entrada no `dataLayer`); é defesa em
    profundidade contra o GTM algum dia montar antes da hora por
    regressão.
  - `atualizarConsentMode(true|false)` roda no mount/cleanup do próprio
    `GoogleTagManager`, mantendo o sinal de consentimento sincronizado
    com o bloqueio real de carregamento.
- **Revogação sem reload manual** (`GoogleTagManager.tsx`, cleanup do
  `useEffect`): ao revogar, nesta ordem:
  1. `atualizarConsentMode(false)` — sinaliza negação pra qualquer tag
     que ainda esteja em voo nesse instante.
  2. `limparCookiesGoogleAnalytics()` (`src/lib/limpar-cookies-google-
     analytics.ts`) — remove por prefixo (`_ga`, `_ga_*`) os cookies já
     gravados, tentando host exato com e sem `domain=` explícito. De
     propósito NÃO tenta adivinhar um domínio raiz tipo
     `.syntaks.com.br` a partir do hostname — isso quebraria para TLDs
     de 2 níveis como `.com.br` (ver comentário no código).
  3. **Recarregamento automático controlado**
     (`window.location.reload()`) — só quando o GTM de fato chegou a
     carregar nesta mesma página (flag em memória
     `gtmJaCarregouNestaPagina`). Necessário porque remover a tag
     `<script>` do DOM não desfaz o que o `gtm.js` já inicializou em
     memória (listeners, temporizadores, tags já disparadas) — só um
     reload garante que nada continue rodando.
- **CSP** (`src/lib/security-headers.ts`): adicionado
  `https://www.googletagmanager.com` a `script-src` (sem curinga), e
  `www.googletagmanager.com` / `www.google-analytics.com` /
  `analytics.google.com` (sem curinga) + `*.google-analytics.com` (com
  curinga, justificado — endpoints regionais do GA4) a `connect-src`.
  Aplicado em todo o site, não só no institucional — ver seção 6.

## 4. Achado crítico durante a validação (CORRIGIDO)

A CSP vigente **antes desta mudança** não liberava nenhum domínio do
Google — confirmado empiricamente, não só por leitura de código: o
console do navegador reportava
`"Loading the script 'https://www.googletagmanager.com/gtm.js?...' violates
the following Content Security Policy directive"`, e a requisição
falhava com `requestfailed ... csp`. Ou seja: **sem a correção de CSP, o
contêiner GTM nunca chegaria a carregar de verdade em produção**, mesmo
com todo o resto (consentimento, Consent Mode, revogação) correto.
Corrigido e revalidado nesta mesma sessão.

## 5. Evidência de que o GA4 já está publicado e ativo dentro do contêiner

Depois da correção de CSP, um teste real (Playwright, requisições de
rede capturadas) mostrou:

```
RESPONSE 200 https://www.googletagmanager.com/gtm.js?id=GTM-5W39Q2G3
RESPONSE 204 https://www.google-analytics.com/g/collect?v=2&tid=G-QTD7L31DLY&...&en=page_view&...
```

(Evidência histórica — capturada com o contêiner anterior,
`GTM-5W39Q2G3`, preservada tal como foi registrada. O código já usa o
novo `GTM-NL4KPPQC` desde 2026-12-17; a revalidação desta mesma
evidência com o novo contêiner acontece na homologação integrada, seção
10, depois das configurações administrativas no novo GTM.)

Os parâmetros do hit capturado não incluem nenhuma informação pessoal
identificável (nome, e-mail, telefone, documento) — só o schema padrão
do GA4 (client ID aleatório, resolução de tela, idioma, URL/título da
página, hints de user-agent).

## 6. Segurança — CSP compartilhada entre ambientes (decisão técnica)

**Avaliado e descartado**: restringir a liberação de CSP só ao host
institucional via `src/proxy.ts` (que já tem lógica host-aware para
outras decisões), em vez de liberar no `next.config.ts` pra todo o site.

Descartado por **risco, não por impossibilidade técnica**: não há
garantia, sem testar contra produção de verdade, de que um header CSP
setado pelo middleware substitui (em vez de SOMAR a) o que
`next.config.ts` `headers()` aplica depois por cima — e enviar duas CSPs
diferentes pro mesmo header soma como interseção (a mais restritiva
vence) nos navegadores. Isso arriscaria reintroduzir silenciosamente o
próprio bug que esta mudança corrige (GTM bloqueado de novo, só que
agora sem nenhum teste automatizado capaz de detectar isso antes do
deploy, já que o comportamento de merge de headers do Next não é
replicável com confiança fora de produção real).

**Decisão**: manter a liberação site-wide. Risco prático considerado
baixo porque:
- Confirmado (grep + teste real em `/app/login` e `/platform/login`)
  que nenhum componente fora de `institucional/layout.tsx` monta o
  `GoogleTagManager` ou referencia o ID do contêiner — a permissão de
  CSP fica dormente em todo o resto do sistema.
- Os domínios liberados são só do Google (sem curinga amplo tipo
  `*.com`), reduzindo a superfície mesmo no pior caso hipotético de um
  componente futuro carregar algo de lá por engano.

Confirmado por teste automatizado (`security-headers.test.ts`, 2 testes
novos): `script-src` libera só o domínio exato do GTM (sem curinga);
`connect-src` libera GTM e GA4, com curinga só em
`*.google-analytics.com` — justificado (endpoints regionais do GA4 sem
lista pública fechada de nomes).

## 7. Validação complementar — resultados

Todos os itens pedidos, validados com Playwright contra o ambiente
local real (não simulação/unidade):

| Validação | Resultado |
|---|---|
| Nenhuma requisição ao GTM/GA4 antes do consentimento | ✅ 0 requisições |
| Carregamento após autorização | ✅ GTM (200) + GA4 (204) |
| Ausência de requisições novas após revogação (navegação seguinte) | ✅ 0 requisições, `#gtm-script` ausente do DOM |
| Remoção dos cookies analíticos | ✅ `_ga` e `_ga_<sufixo>` reais removidos |
| Ausência de eventos duplicados de page_view (1 carregamento) | ✅ exatamente 1 hit, mesmo com React Strict Mode (dev) duplicando o efeito de mount |
| Visualização de página em navegação SPA (voltar/avançar incluídos) | ✅ corrigido — ver seção 12 |
| Ausência de informações pessoais nos parâmetros enviados | ✅ só schema padrão do GA4 |
| Funcionamento correto após nova autorização | ✅ GTM volta a carregar normalmente |
| Ausência do GTM no CRM/demo/plataforma/sites dos contratantes | ✅ confirmado em runtime (`/app/login`, `/platform/login`) e por grep estático |
| Revogação sem reload manual do visitante | ✅ reload disparado pelo próprio app, não pelo teste |

### O que depende do painel do GTM/GA4, fora do alcance do código

- Se as tags configuradas dentro do contêiner respeitam o Consent Mode
  nativamente (comportamento padrão do template GA4 do GTM, não
  confirmável sem acesso ao painel).
- Retenção de dados, região de processamento e configurações de
  privacidade da propriedade GA4 (mesmo tipo de pendência já registrado
  para o Sentry).
- Qualquer tag adicional publicada no contêiner no futuro.

## 8. Inventário técnico (replicado da Política de Cookies)

| Tecnologia | Fornecedor | Categoria | Armazenamento |
|---|---|---|---|
| Preferências de cookies | Syntaks (primeira parte) | Estritamente necessário | Armazenamento local (12 meses) |
| Sentry | Sentry (Functional Software, Inc.) | Estritamente necessário | Sem cookie |
| Google Tag Manager | Google LLC | Analítico — carregado só após consentimento | Não aplicável (não é, em si, um cookie) |
| Google Analytics 4 | Google LLC | Analítico | Cookie (`_ga`, `_ga_*`) — duração definida pelo Google, consultar painel |

## 9. Pendências administrativas / decisões para homologação

1. Confirmar retenção/região de dados da propriedade GA4 no painel do
   Google Analytics, se for exigido maior precisão na Política de
   Privacidade.
2. Decidir, numa fase futura, se vale configurar rastreamento de
   `page_view` em navegação SPA (pendência da seção 7).
3. Revisitar a decisão de CSP compartilhada (seção 6) caso, no futuro,
   algum outro componente precise carregar script de um domínio externo
   amplo — reavaliar o custo/risco da alternativa via `proxy.ts` nesse
   momento, com acesso a um ambiente de staging real pra testar o
   comportamento de merge de headers com segurança.

## 10. Plano de homologação em produção

1. Deploy normal (sem flag/feature toggle — a própria arquitetura já é
   "desligada por padrão": sem consentimento analítico, nada carrega).
2. Pós-deploy, repetir manualmente em produção (`https://syntaks.com.br`)
   os mesmos 9 cenários da seção 7, com atenção especial a:
   - CSP realmente permite o GTM em produção (não só em dev) — checar
     consola do navegador por qualquer violação de CSP.
   - O hit real do GA4 aparece no **Realtime** do painel do Google
     Analytics.
3. Confirmar visualmente que o banner/modal de cookies continua
   funcionando normalmente (nenhuma regressão visual).

## 11. Estratégia de rollback

- **Reversão completa e imediata**: reverter o commit desta fase (sem
  dependência de migration de banco — toda a mudança é só
  código/config) e fazer novo deploy. Nenhum dado de usuário é perdido
  (cookies de terceiros no navegador do visitante não são afetados pelo
  rollback do servidor).
- **Reversão parcial, sem rollback de código** (mais rápida): remover
  ou pausar a tag GA4 diretamente no painel do Google Tag Manager
  (publicar uma versão do contêiner sem a tag, ou pausar o contêiner
  inteiro) — o `gtm.js` continua carregando (se CSP permitir), mas sem
  nenhuma tag ativa dentro dele, efetivamente zerando a coleta sem
  precisar de novo deploy do site.
- Em ambos os casos, nenhuma migration de banco está envolvida nesta
  fase — rollback é puramente de código/configuração externa.

## 12. Ajuste final — page_view em navegação SPA

Autorizado pelo usuário em 2026-12-17: correção da limitação da seção 7
("navegação SPA não dispara novo page_view"). Explicitamente enquadrada
pelo usuário como conclusão de uma funcionalidade já prevista na
integração do GA4, não como novo evento comercial.

### Investigação: resolve sem código?

Investigado primeiro, como pedido: a opção "Alterações no histórico do
navegador" da Medição otimizada do GA4 (Enhanced Measurement) — se
ativada no painel do GA4 (Admin → Fluxos de dados → fluxo da web →
engrenagem da Medição otimizada), o próprio GA4 instala um listener
global de `history.pushState`/`replaceState` e dispara `page_view`
sozinho, sem nenhum código nosso. Isso bateria exatamente com o padrão
de navegação do App Router do Next.js (troca de rota via History API).

**Não foi possível confirmar nem ativar essa configuração** — está no
painel administrativo do GA4, fora do alcance do código/repositório. Um
teste real confirmou que, no estado atual, uma navegação puramente
client-side **não** dispara `page_view` automático nenhum — ou essa
opção está desligada para este fluxo, ou (menos provável) o mecanismo
nativo do GA4 não reconhece a forma específica como o App Router
dispara a mudança de histórico. Sem acesso ao painel, não dá pra saber
qual das duas.

**Decisão**: implementar a correção em código agora (não bloquear nisso
uma dependência externa incerta), e informar como alternativa/
complementar a opção de painel abaixo.

**Instrução para o painel, se o usuário preferir essa via no futuro**:
GA4 Admin → Fluxos de dados → selecionar o fluxo do stream `16573668816`
→ ícone de engrenagem "Medição otimizada" → conferir se "Alterações no
histórico do navegador" está ativada. Se for ativada E a correção em
código abaixo permanecer ativa ao mesmo tempo, **pode haver contagem
duplicada de page_view** (um pelo listener nativo do GA4, outro pelo
nosso evento customizado) — usar só um dos dois mecanismos.

### Implementação

- `src/lib/analytics-page-view-spa.ts` (novo): `pushPageViewSpa()`,
  função pura, empilha no `dataLayer` um evento customizado
  `syntaks_virtual_pageview` (deliberadamente **não** `"page_view"` —
  esse nome é o evento nativo do próprio gtm.js/GA4, reutilizá-lo
  criaria ambiguidade com qualquer mecanismo nativo do Google que
  porventura escute por esse nome exato, incluindo a própria Medição
  otimizada caso seja ativada later).
- `src/components/institucional/GoogleTagManager.tsx`: novo efeito
  usando `usePathname()` (next/navigation). Guarda o ÚLTIMO pathname já
  contado (não só o primeiro) num `useRef` — só dispara o evento quando
  o pathname MUDA em relação ao último contado:
  - Primeira execução (carregamento inicial, já contado pelo page_view
    nativo do gtm.js): não dispara.
  - Mesma pathname de novo (artefato de duplo-disparo do efeito em React
    Strict Mode, dev): não dispara — tratado como repetição, não como
    navegação nova.
  - Pathname diferente do último contado (navegação real, inclusive
    botão voltar/avançar revisitando uma página já vista antes): sempre
    dispara.
  - Só ativo enquanto `autorizado` (consentimento analítico vigente) —
    reusa o mesmo gate de consentimento do resto do componente, sem
    lógica nova de consentimento.
- Nenhuma dependência nova instalada. Nenhuma mudança na arquitetura de
  consentimento, Consent Mode ou revogação (reaproveitados tal como
  estavam).

### Pendência administrativa para o evento ter efeito real no GA4

O evento `syntaks_virtual_pageview` empilhado no `dataLayer` **não
aparece sozinho no GA4** — precisa de um gatilho + tag configurados no
painel do Google Tag Manager (fora do alcance do código):

1. **Gatilho**: tipo "Evento personalizado" (Custom Event), nome do
   evento exatamente `syntaks_virtual_pageview`.
2. **Tag**: tipo "Evento do GA4" (GA4 Event), ID de medição apontando
   pra mesma propriedade (`G-QTD7L31DLY`), nome do evento `page_view`,
   com os campos `page_location`, `page_path` e `page_title` mapeados
   das variáveis de camada de dados `pageLocation`, `pagePath` e
   `pageTitle` (os mesmos nomes usados em `pushPageViewSpa`).
3. Acionado pelo gatilho do passo 1.
4. Publicar a versão do contêiner.

Sem esse passo manual no GTM, o código já está pronto e testado, mas o
GA4 ainda não vai mostrar as visualizações de página da navegação SPA
até alguém configurar isso no painel.

### Validação — evidências reais (não simulação)

Todos os critérios de aceite confirmados com Playwright contra o
ambiente local real, navegando pelo host institucional de verdade (via
`--host-resolver-rules` do Chromium mapeando `syntaks.com.br` para
`127.0.0.1`, sem tocar `/etc/hosts`) clicando num link real da página
(não simulação de API):

| Cenário | Resultado |
|---|---|
| Única visualização no carregamento inicial | ✅ 0 eventos virtuais logo após aceitar |
| Navegação SPA real (clique em `<Link>`) dispara 1 evento | ✅ 1 evento, com `pagePath`/`pageLocation`/`pageTitle` corretos |
| Botão "voltar" do navegador dispara novo evento | ✅ total acumulado foi de 1 para 2 |
| Botão "avançar" do navegador dispara novo evento | ✅ total acumulado foi de 2 para 3 |
| Ausência de duplicação (mesma página, sem navegar) | ✅ garantido pela lógica do `useRef` (ver implementação) |
| Ausência de rastreamento antes do consentimento | ✅ 0 requisições |
| Ausência de rastreamento após revogação (mesmo navegando) | ✅ 0 requisições novas, `#gtm-script` ausente do DOM |
| Funcionamento após nova autorização | ✅ `#gtm-script` volta ao DOM |
| Ausência de informações pessoais nos eventos | ✅ só `pagePath`/`pageLocation`/`pageTitle`, nenhum dado de usuário |
| Isolamento entre institucional/CRM/demo/plataforma preservado | ✅ inalterado (nenhuma mudança fora de `GoogleTagManager.tsx` e do novo módulo `analytics-page-view-spa.ts`, ambos já restritos ao institucional) |

Também corrigido no caminho, só para viabilizar este teste localmente
(sem efeito em produção): adicionado temporariamente
`allowedDevOrigins` ao `next.config.ts` para o Chromium de teste
conseguir se comunicar com o servidor de desenvolvimento sob o host
mapeado — **revertido** logo depois da validação, não faz parte do
commit desta fase.

### Validação automatizada (unitária)

`src/lib/analytics-page-view-spa.test.ts` (3 testes): formato do
evento, nome do evento nunca é `"page_view"`, não apaga entradas
anteriores do `dataLayer`.

Suíte completa revalidada após esta correção: `tsc`, lint, **3979/3979
testes**, `next build` limpo.

## 13. Atualização do identificador oficial do GTM (2026-12-17)

Autorizado pelo usuário: nova conta própria do Google Tag Manager,
vinculada ao e-mail institucional `contato@syntaks.com.br`, com novo
contêiner `GTM-NL4KPPQC`, substituindo `GTM-5W39Q2G3`. GA4
(`G-QTD7L31DLY`) e o fluxo (`16573668816`) **não mudaram** — só o
contêiner GTM.

### Investigação da origem do identificador anterior

Buscado em todo o histórico de git do repositório (`git log -S`, todas
as branches) e em toda a árvore de arquivos atual: `GTM-5W39Q2G3`
**nunca existiu em nenhum commit** — não havia nenhuma integração de
GTM antes desta própria Fase 142. A única origem rastreável é a
instrução original do usuário no início desta fase, que colou uma
captura de tela do painel "Instruções para instalação" do próprio
Google Tag Manager mostrando esse ID e o snippet de instalação padrão.
Não há nenhum outro registro (memória do projeto, documentação de fases
anteriores, variável de ambiente) que preceda ou explique de qual conta
Google esse contêiner vinha antes desta fase — o mais provável, dado o
contexto (criação de uma conta *nova*, dedicada, vinculada ao e-mail
institucional só agora), é que o contêiner anterior vivesse numa conta
pessoal/de terceiros do Google, não numa conta da própria Syntaks — mas
isso é inferência, não um fato confirmado por este código ou por este
repositório.

### Alterações realizadas

- `src/components/institucional/GoogleTagManager.tsx`: `GTM_ID`
  atualizado para `GTM-NL4KPPQC`, comentário explicando a substituição.
- Nenhum teste automatizado referenciava o ID antigo diretamente
  (confirmado por grep) — nada quebrou, nenhum teste precisou de ajuste.
- Esta documentação (seções 2 e 5) atualizada preservando o registro
  histórico do contêiner anterior, como pedido.
- **Nenhuma segunda tag GTM foi adicionada** — continua sendo uma única
  tag, condicionada ao consentimento, exatamente como antes (só o valor
  do ID mudou).
- Mecanismo de consentimento, Consent Mode v2, revogação, limpeza de
  cookies, CSP e rastreamento SPA — **intactos**, nenhuma linha alterada
  fora da constante `GTM_ID` e do comentário acima dela.

### Validação

`tsc` limpo, lint limpo, suíte completa **3979/3979 testes** passando,
`next build` limpo (confirmado após a troca do ID).

### Pendência

A evidência de rede real (seção 5) e os 8 cenários de validação SPA
(seção 12) foram capturados com o contêiner **anterior**. Precisam ser
revalidados com o novo `GTM-NL4KPPQC` assim que as configurações
administrativas do novo contêiner (gatilho + tag do evento
`syntaks_virtual_pageview`, publicação da versão) estiverem concluídas
— é exatamente a homologação integrada que o usuário pediu para fazer a
seguir, antes de qualquer commit/push/deploy.

## 14. Por que o Tag Assistant não encontrou nenhuma tag (2026-12-17)

Depois da configuração administrativa do novo contêiner, o usuário
tentou conectar o Tag Assistant a `https://syntaks.com.br` e nenhuma
tag foi encontrada. Investigado:

### 1. Implementação só existe localmente

Confirmado por `git status`/`git log`: **nenhum commit** de toda a
Fase 142 (GTM, GA4, Consent Mode, revogação, CSP, páginas legais,
rastreamento SPA) existe no histórico — tudo seguia como alteração não
commitada no working tree. Confirmado também batendo direto em
produção: `https://www.syntaks.com.br/` não continha
`googletagmanager.com`, nenhum `GTM-*`, nenhum
`syntaks_virtual_pageview`. Isso explica 100% do sintoma: o Tag
Assistant não tinha o que encontrar porque nada havia sido publicado.

### 2. Alterações a implantar

Todos os arquivos listados na seção "Arquivos do commit", abaixo.

### 3. Mudanças não relacionadas presentes no working tree

Identificadas e deliberadamente mantidas fora do commit (`git add`
nomeado por arquivo, nunca `-A`):

- `docs/tecnico/fase-141-dominios-personalizados/` e
  `docs/operations/runbook-dominio-cliente.md` — documentação de uma
  auditoria anterior, sob instrução própria e separada de não
  commitar.
- `.scratch-debug-spa2.mjs` — script de debug esquecido na raiz do
  projeto, nunca deveria ser commitado.

### 4. Risco de duplicidade com "Alterações no histórico do navegador"

Risco real, não hipotético: se essa opção de Medição otimizada
estiver habilitada no painel do GA4 para o fluxo `16573668816`, ela
escuta os mesmos eventos `pushState`/`replaceState` do Next.js router
que disparam `syntaks_virtual_pageview` — rodando as duas juntas conta
cada navegação SPA duas vezes. Esta configuração só é verificável no
painel administrativo do GA4 (Admin → Fluxos de dados → fluxo do site
→ Medição otimizada → engrenagem); o usuário confirmou que vai manter
essa opção desativada.

### 5. Consentimento de cookies

Reverificado com teste real em navegador (Playwright, mesmo método das
seções anteriores): 0 requisições/scripts do GTM antes do
consentimento; exatamente 1 requisição ao contêiner correto
(`GTM-NL4KPPQC`) depois de "Aceitar todos"; sequência de Consent Mode
no `dataLayer` correta (`consent default: denied` → `gtm.js` →
`consent update: analytics_storage: granted`).

## 15. Correção do `page_referrer` em navegação SPA (2026-12-17)

### Problema identificado

A orientação administrativa original (seção sobre configuração do
GTM) recomendava usar a variável integrada `{{Page Referrer}}` do GTM,
que lê `document.referrer`. Esse valor é preenchido pelo navegador
apenas no carregamento real da página (hard load) e **nunca é
atualizado** por navegação via `pushState`/`replaceState` — ou seja,
toda visualização virtual subsequente mandaria ao GA4 sempre o mesmo
referrer do primeiro acesso (ou vazio), nunca a página anterior real
dentro da própria SPA.

### Correção implementada

`GoogleTagManager.tsx` já rastreava o último pathname contado
(`ultimoPathnameContadoRef`) para decidir quando disparar uma nova
visualização virtual. Foi adicionado um segundo ref
(`ultimaUrlContadaRef`) guardando a URL completa da última página
efetivamente contada. No disparo de cada `syntaks_virtual_pageview`
subsequente, o valor desse ref — capturado *antes* de ser
sobrescrito com a URL atual — é enviado como `pageReferrer`, um novo
campo em `DadosPageViewSpa` (`src/lib/analytics-page-view-spa.ts`).

Isso substitui a necessidade da variável integrada `{{Page Referrer}}`
do GTM: no painel, o parâmetro `page_referrer` da tag
"GA4 - Virtual Pageview" deve agora ser mapeado para uma variável de
camada de dados `DLV - pageReferrer` (lendo o campo `pageReferrer` do
evento), não para `{{Page Referrer}}`.

### Critérios de aceite verificados

- **Primeira visualização preservada**: a primeira execução do efeito
  (carregamento inicial) continua apenas registrando o pathname/URL de
  partida, sem disparar `pushPageViewSpa` — comportamento inalterado.
- **Consentimento e revogação respeitados**: a verificação
  `if (!autorizado) return;` no topo do efeito não foi tocada; testado
  de novo com navegação SPA real sem consentimento — 0 eventos
  empilhados, 0 script GTM no DOM.
- **Ausência de PII nas URLs**: o site institucional só tem rotas
  estáticas e fechadas (`/`, `/planos`, `/politica-de-privacidade`,
  `/termos-de-uso`, `/politica-de-cookies` — confirmado em
  `src/proxy.ts`/`decidirRotaInstitucional`), sem segmento dinâmico
  nem query string com identificador — `pagePath`/`pageLocation`/
  `pageReferrer` só podem assumir um desses valores fixos.
- **Navegação real validada de ponta a ponta** (Playwright, com
  `--host-resolver-rules` + `allowedDevOrigins` temporário, revertido
  depois do teste): sequência `/` → `/planos` → `/politica-de-cookies`
  → voltar (back) → avançar (forward) produziu exatamente 4 eventos
  virtuais (carga inicial não conta), cada um com `pageReferrer`
  correto apontando para a página efetivamente anterior na navegação
  real — inclusive nos dois eventos gerados pelos botões voltar/avançar
  do navegador, onde `pageReferrer` aponta certo para `/politica-de-
  cookies` e `/planos` respectivamente, nunca para o referrer externo
  do carregamento original.

### Validação

`tsc` limpo, lint limpo, suíte completa **3979/3979 testes** passando
(2 testes de `analytics-page-view-spa.test.ts` atualizados para
incluir `pageReferrer`), `next build` limpo, testes de navegação/
consentimento reais em navegador confirmando o comportamento acima.

## 16. Arquivos do commit (pendente de autorização)

Lista exata a usar com `git add` nomeado por arquivo — nada além
disto, e especificamente excluindo a Fase 141, o runbook de domínios e
`.scratch-debug-spa2.mjs`:

```
src/app/institucional/layout.tsx
src/app/institucional/politica-de-cookies/page.tsx
src/app/institucional/politica-de-privacidade/page.tsx
src/components/institucional/GerenciadorCookies.tsx
src/components/institucional/GoogleTagManager.tsx
src/lib/security-headers.ts
src/lib/security-headers.test.ts
src/lib/analytics-consent-mode.ts
src/lib/analytics-consent-mode.test.ts
src/lib/limpar-cookies-google-analytics.ts
src/lib/limpar-cookies-google-analytics.test.ts
src/lib/analytics-page-view-spa.ts
src/lib/analytics-page-view-spa.test.ts
docs/tecnico/fase-142-google-tag-manager/01-GTM-GA4-IDENTIFICADORES-E-VALIDACAO.md
```

## 17. Parecer técnico (2026-12-17) — SUPERADO, ver seção 19

**GO**, condicionado à autorização explícita do usuário para
commit/push/deploy.

Justificativa: a implementação está completa, testada e documentada;
o `page_referrer` foi corrigido e validado ponta a ponta com navegação
real (incluindo voltar/avançar); o risco de duplicidade com a Medição
otimizada foi identificado e tratado administrativamente pelo próprio
usuário; a lista exata de arquivos do commit foi definida para excluir
tudo que não pertence a esta fase. A única pendência remanescente é a
revalidação da evidência de rede contra o contêiner novo
(`GTM-NL4KPPQC`) em produção, depois do deploy — não é bloqueante para
autorizar o deploy em si, é o próprio propósito dele.

Antes da autorização de commit, o usuário pediu uma confirmação
adicional (seção 18) que revelou um problema real — este parecer foi
substituído pelo da seção 19, depois da correção.

## 18. Problema encontrado antes do commit: PII em query string vazando para `pageReferrer` (2026-12-17)

Pedido do usuário, antes de autorizar o commit: confirmar que query
strings arbitrárias não pudessem transmitir dados pessoais ao GA4,
já que `window.location.href` carrega query string mesmo em rotas
estáticas.

### Reprodução real

Confirmado por teste real, não hipotético:

```
http://syntaks.com.br:3000/planos?email=teste@exemplo.com&nome=Fulano+de+Tal
```

responde **200** normalmente — `decidirRotaInstitucional` decide só
por *pathname*; nada no roteamento valida ou descarta query string.
Depois de aceitar o consentimento e navegar via SPA pra
`/politica-de-cookies`, o evento empilhado trouxe:

```json
"pageReferrer": "http://syntaks.com.br:3000/planos?email=teste@exemplo.com&nome=Fulano+de+Tal"
```

O e-mail e o nome da query string foram carregados em texto puro,
prontos para ir ao GA4.

### Causa raiz

`pageLocation` (já existente antes desta fase) e `pageReferrer`
(introduzido na seção 15) eram ambos construídos a partir de
`window.location.href` sem nenhuma limpeza de query string ou
fragmento. `pagePath` nunca teve esse problema (`usePathname()` não
inclui query string). A correção da seção 15 amplificou o risco
pré-existente de `pageLocation`: a mesma informação sensível passou a
viajar duas vezes — uma no evento da própria página, outra, com um
passo de atraso, como `pageReferrer` do evento da página seguinte.

A operação foi interrompida nesse ponto — nenhum commit foi realizado
até a correção abaixo ser implementada e revalidada.

### Correção implementada

Nova função `urlSemQueryNemFragmento` em
`src/lib/analytics-page-view-spa.ts`: usa o parser nativo `URL` do
navegador e devolve só `origin + pathname`, descartando query string e
fragmento; se a entrada não for uma URL válida, devolve-a sem
alteração (defensivo, nunca deveria acontecer em runtime real).
`GoogleTagManager.tsx` agora passa toda leitura de
`window.location.href` por essa função antes de usá-la tanto para
`pageLocation` quanto para alimentar `ultimaUrlContadaRef` (o valor
que vira `pageReferrer` da navegação seguinte) — a limpeza acontece no
ponto de captura, então a string suja nunca chega a ser armazenada em
nenhum dos dois refs.

Escopo da correção: os dois campos que o **nosso código** envia
(`pageLocation` do evento virtual e `pageReferrer`). O `page_location`
automático do GTM para o carregamento inicial (nativo do `gtm.js`,
fora do nosso controle) não foi alterado — se precisar da mesma
proteção, isso exigiria uma variável de transformação (Lookup
Table/RegEx) configurada no próprio painel do GTM, o que é
administrativo, não código; registrado como pendência na seção 19.

### Validação

- 6 testes novos para `urlSemQueryNemFragmento` (remove query string;
  remove fragmento; remove os dois juntos; preserva URL já limpa;
  preserva a raiz; devolve a entrada original se não for uma URL
  válida).
- Reprodução do cenário de ataque refeita após a correção: mesma URL
  com `?email=...&nome=...`, mesma navegação SPA — `pageReferrer`
  resultante: `http://syntaks.com.br:3000/planos`, sem nenhum traço de
  PII. Confirmado programaticamente (busca por `teste@exemplo.com` e
  `Fulano` no JSON do evento = ausente).
- Sequência completa de navegação (`/` → `/planos` →
  `/politica-de-cookies` → voltar → avançar) re-executada do zero
  depois da correção — mesmo resultado de antes (4 eventos, dedupe
  correto, `pageReferrer` certo em cada um), confirmando ausência de
  regressão.
- `tsc` limpo, lint limpo, suíte completa **3985/3985 testes**
  passando (6 a mais que a rodada anterior), `next build` limpo.

## 19. Parecer técnico final (2026-12-17)

**GO**, condicionado à autorização explícita do usuário para
commit/push/deploy — este parecer substitui o da seção 17.

Justificativa: a implementação está completa, testada e documentada;
o `page_referrer` foi corrigido para refletir a navegação real da SPA
e, numa segunda rodada, sanitizado para nunca carregar query string
nem fragmento — fechando um vazamento real de PII que foi reproduzido
e confirmado, não apenas hipotético; o risco de duplicidade com a
Medição otimizada foi identificado e tratado administrativamente pelo
usuário; a lista de arquivos do commit (seção 16, inalterada) exclui
tudo que não pertence a esta fase.

Pendências remanescentes, nenhuma bloqueante para o deploy em si:
- Revalidar a evidência de rede contra o contêiner novo
  (`GTM-NL4KPPQC`) em produção, depois do deploy.
- Avaliar, à parte, se o `page_location` automático do GTM (fora do
  nosso código) também precisa de uma transformação de query string no
  próprio painel do GTM.

## 20. Deploy, smoke test em produção e correção da CSP de `img-src` (2026-12-18)

### 20.1. Push e deploy

Commit `2dc7a16` enviado para `origin/main`
(`caae842..2dc7a16`), confirmado como o único commit à frente do
remoto antes do push e contendo exatamente os 14 arquivos da seção 16.
Deploy confirmado em produção via o cabeçalho `Content-Security-Policy`
da resposta de `https://www.syntaks.com.br/` (incondicional — não
depende de consentimento do visitante), que passou a incluir
`www.googletagmanager.com` em `script-src` e os domínios do GA4 em
`connect-src`.

### 20.2. Smoke test em produção

Validado com Playwright real contra `https://www.syntaks.com.br/`:
- Carga inicial sem consentimento: 0 requisições GTM/GA4 (fail-closed
  confirmado).
- Banner de cookies visível normalmente.
- Após "Aceitar todos": `gtm.js?id=GTM-NL4KPPQC` carregado — contêiner
  correto.
- Navegação SPA (`/` → `/planos`): evento `syntaks_virtual_pageview`
  disparado no dataLayer com `pageReferrer: "https://www.syntaks.com.br/"`
  — comportamento correto.
- `/app/login` e `/platform/login` em `demo.syntaks.com.br`: 0
  requisições GTM em ambas — isolamento confirmado.
- Nenhum erro de console nesta rodada.

Nesta primeira rodada, nenhuma requisição ao GA4 foi observada — a
publicação ("Submit") das configurações feitas no painel do GTM ainda
não tinha sido confirmada. Após a publicação, o Tag Assistant detectou
o contêiner `GTM-NL4KPPQC` corretamente e a tag GA4 (`G-QTD7L31DLY`)
disparou uma vez — porém o console acusou 6 violações da diretiva
`img-src`, bloqueando `https://www.googletagmanager.com/td` e
`https://www.googletagmanager.com/a`.

### 20.3. Causa confirmada e correção

`img-src` nunca incluiu `googletagmanager.com` — só `script-src` e
`connect-src` tinham sido liberados (seções anteriores). Duas tags do
próprio contêiner (diagnóstico `/td` e pixel de fallback `/a`) carregam
como `<img>`, não via `<script>`/`fetch`, e por isso não eram cobertas
por essas duas diretivas.

Correção em `src/lib/security-headers.ts`: adicionado
`https://www.googletagmanager.com` (host exato, sem curinga, igual ao
padrão já usado em `script-src`/`connect-src`) ao array `imgSrc`.
Comentário do mapa de domínios atualizado para documentar as três
diretivas num só lugar.

**Sobre o escopo "exclusivamente institucional" pedido**: a CSP deste
projeto é construída por `construirHeadersSeguranca()` e aplicada
site-wide via `next.config.ts` `headers()` — não há (e a seção 14/
comentário do próprio arquivo já documenta a decisão, tomada antes
desta correção, de não introduzir) uma CSP diferente por host/caminho,
pelo risco de duas CSPs no mesmo header serem somadas como interseção
pelo navegador em vez de uma substituir a outra. A liberação de
`img-src` segue exatamente o mesmo padrão já adotado para `script-src`
e `connect-src` nesta mesma fase: site-wide na configuração, mas
dormente fora de `institucional/layout.tsx`, porque `GoogleTagManager.tsx`
só é importado ali — confirmado por grep e, nesta mesma seção, por
teste real mostrando 0 requisições GTM em `/app/login` e
`/platform/login`. Nenhuma permissão nova de fato chega a tenants,
plataforma administrativa ou ambiente demo: eles continuam sem nenhum
componente que carregue o GTM.

### 20.4. Testes e build

- `npx tsc --noEmit`: limpo.
- `npx eslint` nos dois arquivos alterados: limpo.
- `npx vitest run src/lib/security-headers.test.ts`: 10/10 (1 teste
  novo, cobrindo que `img-src` libera só o host exato do GTM, sem
  curinga e sem `google-analytics`).
- `npx vitest run` (suíte completa): **3986/3986** (3985 + 1 novo).
- `next build` (produção): limpo, sem erros.

### 20.5. Parecer

**GO**, condicionado à autorização explícita do usuário para
commit/push/deploy desta correção pontual — nenhuma outra regra de
consentimento, revogação ou isolamento do GTM foi alterada.
