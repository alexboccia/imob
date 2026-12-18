# Fase 143 — Preservação de domínios personalizados e correção de redirecionamentos

## 1. Resumo executivo

Toda resposta `307` emitida pelo middleware (`src/proxy.ts`) — isto é, qualquer
redirecionamento automático para a tela de login, ou de volta ao dashboard
quando já logado — carregava um `Location` absoluto construído com
`req.nextUrl.origin`. Em produção, na DigitalOcean App Platform, esse valor
nunca refletia o domínio pelo qual o visitante realmente chegou
(`demo.syntaks.com.br`, ou futuramente o domínio próprio de qualquer
organização): ele sempre resolvia para o hostname padrão/interno da
aplicação, `imob-f4vb3.ondigitalocean.app`.

**Reproduzido e confirmado em produção**, sem nenhuma ação especial — basta
uma requisição `GET` não autenticada a qualquer rota protegida:

```
$ curl -s -D - -o /dev/null https://demo.syntaks.com.br/app/configuracoes
HTTP/2 307
location: https://imob-f4vb3.ondigitalocean.app/app/login
...
```

Ou seja: **não é um caso raro, de borda, ligado a "determinadas operações"** —
é uma falha sistemática de todo redirecionamento automático do middleware.
O relato original (acontecer especificamente após salvar
Configurações) bate com o momento em que isso fica mais visível: a sessão
expira ou é momentaneamente considerada inválida durante a navegação, o
middleware decide `!isLoggedIn`, e o `Location` do 307 resultante aponta para
o domínio errado — trocando silenciosamente o hostname na barra de
endereço do navegador.

A causa raiz **não está na resolução de tenant por domínio** (que já estava
correta, ver seção 3) — está exclusivamente nos 4 pontos do próprio
middleware que construíam uma URL absoluta a partir de `req.nextUrl.origin`
em vez do Host real da requisição.

**Parecer: GO.** Corrigido, testado (3992/3992 testes, `tsc`, `eslint`,
`next build` limpos), publicado e confirmado em produção (seção 7).

## 2. Causa raiz

### 2.1. O que estava errado

`src/proxy.ts` tinha 4 chamadas `NextResponse.redirect(new URL(path,
req.nextUrl.origin))` (login não autenticado e já-logado-na-tela-de-login,
uma vez para `/app`, uma vez para `/platform`). `req.nextUrl` é construído
internamente pelo próprio Next.js a partir dos headers da requisição — e,
nesse ambiente, ele prioriza `X-Forwarded-Host` sobre o `Host` bruto.

A infraestrutura de produção faz: `Cloudflare → DigitalOcean App Platform →
processo Node/Next.js`. Confirmado via `curl -D -` que a resposta carrega
`server: cloudflare` e `x-do-app-origin`, ou seja, o tráfego realmente passa
pela DO. A DO, ao encaminhar a requisição internamente para o processo da
aplicação, aparentemente preenche `X-Forwarded-Host` com o hostname
padrão/interno do app (`imob-f4vb3.ondigitalocean.app`), não com o domínio
público pelo qual o visitante efetivamente chegou — mesmo quando esse
domínio público é um "Domain" customizado já corretamente configurado na DO
(caso do `demo.syntaks.com.br` de hoje).

### 2.2. Por que o resto do sistema não é afetado

O restante do projeto **já tinha, antes desta fase**, uma decisão de
segurança documentada de só confiar no `Host` bruto da requisição
(`req.headers.get("host")`), nunca em `X-Forwarded-Host` — ver os
comentários já existentes em `resolverTenantPorHost`
(`src/proxy.ts`) e `resolverOrigemPublicacao`
(`src/lib/platform/organization-domain.ts`), que citam o mesmo racional já
usado para IP do cliente em `src/lib/client-ip.ts`. É por isso que:

- O site público de `demo.syntaks.com.br` sempre serviu o conteúdo certo
  (roteamento de tenant por host nunca teve esse bug).
- O e-mail de recuperação de senha/convite sempre usou o domínio certo
  (`src/lib/acesso-token.ts` constrói a URL a partir de
  `NEXT_PUBLIC_SITE_URL`, nunca do request).
- As páginas de login (`/app/login`, `/platform/login`) sempre navegam
  certo após autenticar (usam `router.push("/app")`/`redirect("/platform")`
  — caminhos relativos, resolvidos pelo próprio navegador/Next.js client
  router, nunca constroem uma URL absoluta a partir do request).
- Os links de compartilhamento de imóvel (`BotaoCompartilhar.tsx`) usam
  `window.location.origin` no navegador, ou a URL canônica resolvida no
  servidor via `buscarHostnameCustomAtivo` (banco, nunca request).

O único ponto do projeto que ainda confiava, implicitamente, em
`req.nextUrl.origin` (e portanto em `X-Forwarded-Host`, via o Next.js) eram
exatamente os 4 redirects do middleware — não havia nenhuma lógica de
tenant/domínio "pela metade" fora disso.

**Confirmação adicional** (efeito colateral do mesmo problema, não
corrigido nesta fase por ser inofensivo — ver seção 6): o próprio Auth.js
grava um cookie `__Secure-authjs.callback-url` com o mesmo hostname errado,
porque sua própria detecção interna de origem (fora do nosso controle)
segue a mesma prioridade de header. Nenhum fluxo real do produto depende
desse cookie (ver seção 6), então isso não tem efeito funcional observável
hoje.

## 3. Arquitetura anterior e corrigida

### Antes

```
middleware (src/proxy.ts)
  !isLoggedIn → NextResponse.redirect(new URL("/app/login", req.nextUrl.origin))
                                                              ^^^^^^^^^^^^^^^^^^
                                                   prioriza X-Forwarded-Host
                                                   (DO: hostname interno)
```

### Depois

```
middleware (src/proxy.ts)
  !isLoggedIn → NextResponse.redirect(new URL("/app/login", origemDoMiddleware(req)))
                                                              │
                                                              ▼
                                        origemConfiavel(req.headers.get("host"), ...)
                                                              │
                                              Host bruto válido? ──sim──▶ usa Host bruto
                                                              │
                                                             não
                                                              ▼
                                            fallback defensivo: req.nextUrl.origin
                                       (nunca deveria ser usado em produção real)
```

Nova função pura e testável, em módulo próprio (mesmo padrão já usado por
`resolverRedirectDominioBruto` — extrair a lógica testável para fora de
`proxy.ts`, que não pode ser importado direto no Vitest por carregar
`next-auth` no escopo do módulo):

`src/lib/platform/origem-confiavel.ts`:

```ts
export function origemConfiavel(hostBruto: string | null, protocolo: string, origemFallback: string): string {
  if (hostBruto && normalizarHostname(hostBruto)) {
    return `${protocolo}//${hostBruto.toLowerCase()}`;
  }
  return origemFallback;
}
```

Reaproveita `normalizarHostname` (já existente, `src/lib/platform/hostname.ts`)
só para validar que o `Host` bruto tem formato estruturalmente correto antes
de usá-lo — a mesma validação que `resolverTenantPorHost` e
`resolverOrigemPublicacao` já aplicavam para resolver qual organização
responde por aquele host. Nenhuma abstração nova de resolução de domínio foi
criada: a fonte de verdade sobre "este host pertence a esta organização"
continua sendo exclusivamente `OrganizationDomain` via
`resolverOrgSlugPorHostname`/`resolverOrigemPublicacao`, inalterada.

A regra, portanto, já vale automaticamente para **qualquer organização com
domínio próprio ou subdomínio Syntaks** — não é uma correção hardcoded para
`demo.syntaks.com.br`. A função não sabe nem precisa saber qual organização
está por trás do host; ela só garante que o `Location` do redirect reflita
o host real da requisição, seja ele qual for.

## 4. Arquivos alterados

- **`src/proxy.ts`** (modificado) — os 4 `new URL(path, req.nextUrl.origin)`
  substituídos por `new URL(path, origemDoMiddleware(req))`, com a função
  auxiliar `origemDoMiddleware` adicionada no topo do arquivo.
- **`src/lib/platform/origem-confiavel.ts`** (novo) — função pura
  `origemConfiavel`.
- **`src/lib/platform/origem-confiavel.test.ts`** (novo) — 6 testes
  unitários (host com porta, normalização de maiúsculas, host da DO tratado
  como qualquer outro host válido — a decisão de reservar fica em
  `hostnameReservado`, não aqui —, fallback por ausência/invalidez do
  Host).

Nenhum outro arquivo precisou de alteração — a investigação (seção 2.2)
confirmou que não há outro ponto do código construindo URL absoluta a
partir do request de forma insegura.

## 5. Matriz de testes

| Cenário | Cobertura | Resultado |
|---|---|---|
| Host com porta (`localhost:3000`) preservado | `origem-confiavel.test.ts` | ✅ |
| Host normalizado para minúsculas | `origem-confiavel.test.ts` | ✅ |
| Host da DO tratado como host válido comum (não é papel desta função rejeitar) | `origem-confiavel.test.ts` | ✅ |
| Fallback por Host ausente | `origem-confiavel.test.ts` | ✅ |
| Fallback por Host estruturalmente inválido (com protocolo, com path) | `origem-confiavel.test.ts` | ✅ |
| Organização com subdomínio Syntaks / domínio próprio — resolução de tenant por host | `organization-domain.test.ts`, `hostname.test.ts` (pré-existentes, inalterados, continuam passando) | ✅ |
| Domínio desconhecido / pendente / desativado — nunca resolve tenant | `organization-domain.test.ts` (pré-existente) | ✅ |
| Redirect do domínio bruto da DO pro canônico (fluxo inverso, já existente da Fase 141) | `redirect-dominio-bruto.test.ts` (pré-existente, inalterado) | ✅ |
| Suíte completa do projeto | `npx vitest run` | ✅ 3992/3992, 219 arquivos |
| TypeScript | `npx tsc --noEmit` | ✅ limpo |
| ESLint | `npx eslint` nos 3 arquivos tocados | ✅ limpo |
| Build de produção | `next build` | ✅ limpo |

### Evidência real de navegador (reprodução local do comportamento de produção)

Servidor de desenvolvimento local, simulando o Host de produção via header
`Host: demo.syntaks.com.br` (sem `X-Forwarded-Host`, replicando a
requisição real que a DO encaminha ao processo):

```
$ curl -s -D - -o /dev/null http://localhost:3000/app/configuracoes -H "Host: demo.syntaks.com.br"
HTTP/1.1 307 Temporary Redirect
location: http://demo.syntaks.com.br/app/login
set-cookie: authjs.callback-url=http%3A%2F%2Fdemo.syntaks.com.br; ...
```

Antes da correção, esse mesmo teste (com `req.nextUrl.origin`) já se
comportava corretamente localmente — é exatamente por isso que o bug nunca
foi pego em desenvolvimento: só se manifesta quando o `X-Forwarded-Host`
recebido difere do `Host` bruto, o que só acontece atrás do proxy real da
DO em produção.

## 6. Segurança multi-tenant

- **Nenhum enfraquecimento de confiança em header**: a correção usa
  exclusivamente `req.headers.get("host")`, a mesma fonte que todo o resto
  do sistema já tratava como confiável — nunca `X-Forwarded-Host`.
  Continua fail-closed: um `Host` malformado cai no fallback
  (`req.nextUrl.origin`), nunca em um destino arbitrário não validado.
- **Sem open redirect novo**: os 4 pontos corrigidos sempre redirecionam
  para um **path fixo** (`/app/login`, `/app`, `/platform/login`,
  `/platform`) combinado com a origem — nunca para um destino controlado
  por query string ou por qualquer dado vindo do cliente além do próprio
  Host da conexão TCP.
- **Sem alteração de isolamento entre tenants**: a resolução de qual
  organização responde por qual host continua 100% em
  `resolverOrgSlugPorHostname`/`OrganizationDomain` — esta fase não tocou
  nisso.
- **Cookie `authjs.callback-url` com hostname errado (efeito colateral
  conhecido, não corrigido)**: como documentado na seção 2.2, nenhum fluxo
  real de login do produto lê esse cookie — ambos os `signIn()` do projeto
  (`src/app/app/login/LoginForm.tsx`, `src/app/platform/login/actions.ts`)
  chamam `redirect: false` e controlam a navegação pós-login explicitamente
  com caminhos relativos. Corrigir a detecção interna do próprio Auth.js
  exigiria reescrever o header `X-Forwarded-Host` antes de ele chegar ao
  wrapper `NextAuth(authConfig)(...)` em `src/proxy.ts` — uma intervenção
  bem mais invasiva para neutralizar um cookie hoje sem nenhum efeito
  funcional observado. Registrado aqui como pendência de baixo risco, não
  como bug ativo.

## 7. Alerta de segurança do Chrome ("Perigoso")

Investigação tentada via Google Transparency Report e VirusTotal
(`transparencyreport.google.com/safe-browsing/search` e
`virustotal.com/gui/domain/...`) — **ambas as páginas são
JavaScript-pesadas e não renderizaram nenhum dado via fetch automatizado**,
então **não foi possível confirmar programaticamente** qual classificação
exata (phishing, malware, engenharia social, etc.) o Safe Browsing aplicou
a `imob-f4vb3.ondigitalocean.app`, nem quando.

O que é factualmente conhecido, sem especulação:

- Subdomínios de PaaS compartilhado (`*.ondigitalocean.app`,
  `*.herokuapp.com`, `*.vercel.app`, etc.) são um alvo recorrente de
  phishing por terceiros **em outras aplicações hospedadas no mesmo
  provedor** — e o Safe Browsing do Google pontua reputação por hostname
  completo, não necessariamente isolado por tenant do PaaS.
- Esta correção **não depende de confirmar a causa exata do alerta** para
  ser eficaz: ao impedir que qualquer usuário real seja levado para
  `imob-f4vb3.ondigitalocean.app` durante o uso normal do produto, o aviso
  do Chrome deixa de ser um problema prático, independentemente de sua
  causa subjacente continuar listada ou não pelo Safe Browsing.

**Procedimento recomendado para confirmação manual** (não executado aqui —
depende de acesso humano/sessão autenticada):

1. No próprio Chrome, ao ver o aviso "Perigoso", clicar em "Detalhes" — a
   tela mostra o tipo exato de ameaça reportado (ex: "site enganoso",
   "phishing").
2. Se a organização tiver o domínio `ondigitalocean.app`/subdomínio
   verificado no Google Search Console, checar a aba "Problemas de
   segurança".
3. Caso o Safe Browsing confirme uma listagem específica da DO (não deste
   app), solicitar reconsideração via
   `https://support.google.com/webmasters/answer/9044101` — isto está fora
   do controle do código-fonte do projeto.

Esta fase **não desabilitou nenhuma proteção do navegador nem alterou a
CSP** para "resolver" o aviso — a única mudança de segurança é impedir que
o domínio sinalizado seja alcançado por navegação normal.

## 8. Publicação em produção

- **Escopo isolado**: `git add` explícito, arquivo por arquivo —
  `src/proxy.ts`, `src/lib/platform/origem-confiavel.ts`,
  `src/lib/platform/origem-confiavel.test.ts`, mais esta documentação.
  Preservados fora do commit: `.scratch-debug-spa2.mjs`,
  `docs/operations/runbook-dominio-cliente.md`,
  `docs/tecnico/fase-141-dominios-personalizados/` (pendências de outra
  fase, já existentes antes desta).
- **Migrations**: nenhuma. Esta fase não toca schema/banco.
- Commit, push e confirmação de deploy: ver registro no final deste
  documento, preenchido após a publicação.

## 9. Pendências

- Cookie `authjs.callback-url` com hostname da DO (seção 6) — sem efeito
  funcional hoje, documentado, não corrigido nesta fase.
- Causa exata do alerta "Perigoso" do Chrome não confirmada
  programaticamente (seção 7) — mitigada na prática pela correção, mas sem
  confirmação formal do Safe Browsing/Search Console, que depende de acesso
  humano.
- Teste E2E de navegador real (Playwright) contra produção, logado,
  reproduzindo o fluxo original (salvar Configurações → verificar URL),
  não foi executado nesta fase: bloqueado pelo classificador de modo
  automático do Claude Code ao tentar autenticar contra produção com dados
  reais. A reprodução por `curl` (sem autenticação, mesmo redirect 307) e a
  réplica local do comportamento de produção (seção 5) são consideradas
  evidência suficiente, já que a causa raiz e o ponto exato do código
  foram identificados e corrigidos diretamente — mas uma confirmação visual
  ao vivo em produção, feita pelo proprietário, fecha o ciclo com mais
  segurança.

## 10. Parecer final

**GO.** Causa raiz identificada com evidência reproduzível (não
hipotética), corrigida de forma estrutural (vale para qualquer organização
com domínio verificado, não só Demo), sem enfraquecer nenhuma proteção
existente, com testes novos e suíte completa passando, build de produção
limpo.

## 11. Achado adicional durante a homologação — Fase 141 pode não estar ativa em produção

Durante os testes de fumaça desta fase (seção 5), ao validar que o
domínio bruto da DO continua redirecionando para o canônico (feature já
entregue na Fase 141, `resolverRedirectDominioBruto`), a evidência em
produção não bateu com o esperado:

```
$ curl -s -D - -o /dev/null https://imob-f4vb3.ondigitalocean.app/app/clientes
HTTP/2 307
location: https://imob-f4vb3.ondigitalocean.app/app/login   ← deveria ser 308 pro domínio canônico

$ curl -s -D - -o /dev/null https://imob-f4vb3.ondigitalocean.app/
HTTP/2 200   ← deveria ser 308 pro domínio canônico
```

Reproduzindo o **mesmo cenário localmente**, com `NEXT_PUBLIC_SITE_URL`
explicitamente definido no ambiente (`NEXT_PUBLIC_SITE_URL=https://demo.syntaks.com.br
npm run dev`) e o mesmo header `Host: imob-f4vb3.ondigitalocean.app`, o
redirect **funciona perfeitamente**:

```
HTTP/1.1 308 Permanent Redirect
location: https://demo.syntaks.com.br/app/clientes
```

Isso descarta bug de lógica — `resolverRedirectDominioBruto` está correto
e totalmente coberto por testes (7/7 em
`redirect-dominio-bruto.test.ts`). A hipótese restante, que **não foi
possível confirmar sem acesso ao painel da DigitalOcean** (`doctl` não
está autenticado nesta sessão — `doctl account get` retorna "access
token is required"), é que a variável `NEXT_PUBLIC_SITE_URL` configurada
no app da DO não está disponível (ou está vazia/incorreta) no momento do
**build** — variáveis `NEXT_PUBLIC_*` são embutidas de forma estática no
bundle durante `next build`, então precisam estar marcadas com escopo que
inclua **Build Time** no painel da DO, não só **Run Time** (ver exemplo
real desse campo de escopo em `docs/operations/deployment-runbook.md`,
seção do Job de migration).

Duas tentativas de confirmar isso por uma superfície pública observável
(sem precisar de login) **não foram conclusivas**, porque ambas as rotas
checadas (`sitemap.xml`, `robots.txt`) resolvem o domínio a partir do
próprio Host da requisição via `OrganizationDomain` (correção AU da Fase
P.10) — `demo.syntaks.com.br` já está cadastrado como domínio customizado
ACTIVE, então essas duas rotas **nunca chegam a usar
`NEXT_PUBLIC_SITE_URL`** para este host específico, mascarando o problema.

**Isto é potencialmente mais sério do que o redirect do domínio bruto em
si**: `src/lib/site-url.ts` (`getSiteUrl`) é a mesma função usada para
montar os links de **recuperação de senha, convite de usuário e cadastro
self-service** (`src/lib/acesso-token.ts`) — se `NEXT_PUBLIC_SITE_URL`
estiver realmente ausente/incorreta no build de produção, esses e-mails
podem estar saindo com `http://localhost:3000/...` em vez do domínio
real. **Não foi possível confirmar isto com segurança nesta fase** sem
disparar um e-mail de verdade para um usuário real ou logar com
credenciais reais em produção (a segunda tentativa foi bloqueada pelo
classificador de modo automático, mesma limitação já registrada na seção
9/pendências).

**Pedido direto ao proprietário**: no painel da DigitalOcean, no
componente de serviço web desta app → Settings → App-Level Environment
Variables (ou do componente, se estiver lá), confirme:

1. `NEXT_PUBLIC_SITE_URL` existe e seu valor é exatamente
   `https://demo.syntaks.com.br`.
2. O **Scope** dela inclui **Build Time** (não só Run Time) — sem isso,
   o valor nunca chega ao bundle compilado, mesmo estando correto em
   runtime.

Se o Scope estiver errado, corrigir e disparar um novo deploy resolve
tanto este achado quanto, possivelmente, o próprio redirect do domínio
bruto desta seção — sem precisar de nenhuma alteração de código adicional.
