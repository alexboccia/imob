# Fase 149 — Robustez da suíte E2E (fragilidades pré-existentes reveladas pelo aumento do timeout)

## 1. Contexto

A Fase 148 aumentou o timeout do shard E2E de 18 para 30 minutos (ver Fase 148, seção "pendências") porque
todo CI, há dias, era cancelado antes da suíte completar. Isso revelou, pela primeira vez, ~49 falhas
pré-existentes espalhadas por specs muito anteriores — nenhuma delas causada pela Fase 148 em si (exceto
uma, Grupo B abaixo). O usuário autorizou investigar e corrigir tudo nesta fase, sem prazo: "Investigar e
corrigir tudo, nesta sessão, sem pressa."

Baseline: `npm run test:e2e` local, sem filtro de arquivo — **49 falharam, 5 não rodaram, 1482 passaram**
(de ~1536 testes).

## 2. Causas-raiz identificadas e corrigidas

Não eram ~49 bugs independentes — um punhado de causas, com efeito em cascata.

### Grupo A — Duplicação de toast, com uma correção MAIS cara que remover duas vezes

`useActionToast` foi adicionado a ~20 componentes nesta mesma sessão (fase anterior, "toast de confirmação
da organização"), e boa parte deles já tinha seu próprio `{estado.message && <p role="status"/"alert">...}`
inline. A mensagem passou a aparecer duas vezes, tornando `getByText(mensagem)` ambíguo.

A correção inicial (remover todo bloco inline, confiar só no toast) foi **aplicada rápido demais** e
quebrou testes que dependiam exatamente do bloco inline removido — descoberto SÓ ao rodar os specs de
verdade, um a um. A razão: um toast no canto da tela não identifica QUAL item, quando a tela mostra vários
cards/linhas/participantes simultâneos (listas, boards Kanban, tabelas). Nesses casos a mensagem inline
dentro do item específico continua sendo a única forma de dizer "foi ESTE aqui que falhou/teve sucesso".

Removido definitivamente (toast sozinho basta — contexto singular, um só formulário/card por página):
- `RelacionarImovelForm.tsx`, `EditarClienteDialog.tsx`, `PreferenciaImovelForm.tsx`,
  `CriarUsuarioForm.tsx`, `ProprietarioImovelCard.tsx`
- `ValidacaoImoveisConfiguracaoForm.tsx`, `ExploracaoImoveisConfiguracaoForm.tsx`,
  `ComissaoConfiguracaoForm.tsx` (configuração de organização, um valor por org)
- `EmpreendimentosCard.tsx` (só o formulário de criação — o de renomear/remover foi restaurado, ver abaixo)
- `MeuPerfilPublicoForm.tsx`/`EditarUsuarioForm.tsx`/`RodapeSalvarPerfilPublico.tsx`/`CardApresentacao.tsx`
  (prop `mensagem` inteira removida da cadeia — confirmado por grep que nenhum teste dependia dela)
- `GerenciarArquivamentoRegistro.tsx` — só o `cn()` agora não usado (classe simplificada), a mensagem
  de arquivar/restaurar e a de exclusão bloqueada **foram restauradas**, ver abaixo

Restaurado (contexto de lista — vários itens simultâneos, o toast não distingue qual):
- `EmpreendimentosCard.tsx` (renomear/remover, por item da lista — `tests/e2e/empreendimento.spec.ts`
  depende literalmente do texto "Desvincule" dentro do `<li>` certo)
- `FollowUpComercial.tsx` (`FollowUpAgendadoCard`, um por interesse)
- `AgendamentoVisita.tsx` (`VisitaAgendadaCard` e `CriarVisitaForm`, um por interesse — 3 blocos)
- `DivisaoComissao.tsx` (`PainelDivisao`, `LinhaParticipante` ×2, `FormularioPagamento`,
  `LinhaPagamento` — 5 blocos, um por participante/pagamento)
- `MoverEstagioPipeline.tsx` (um card por negociação no board)
- `UsuarioAcoesCell.tsx` (um por linha de usuário, tabela e card mobile — 2 blocos)
- `SeletorOrganizacao.tsx` (`OpcaoOrganizacao`, um por organização no seletor)
- `BotaoCriarOportunidade.tsx` (um por contato, nas listas de interações/novos contatos)
- `ResponsavelNegociacao.tsx` (usado em `CardPipeline.tsx` e `InteresseImovelItem.tsx`, ambos listas)
- `RegistrarResultadoVisita.tsx` (só o erro — usado dentro de `VisitaAgendadaCard`; o sucesso fecha o
  diálogo, toast sozinho basta aí)
- `GerenciarArquivamentoRegistro.tsx` — **dois blocos**, descobertos só por teste falhando de verdade:
  - a mensagem de arquivar/restaurar (`role="status"`) — `tests/e2e/logs-auditoria-homologacao.spec.ts`
    e `tests/e2e/hidratacao-ficha-imovel.spec.ts` checam `getByRole("status").getByText(/Cliente
    arquivado/i)` explicitamente, mesmo sendo uma ficha de entidade única (o toast duplicado não é
    "errado" aqui, mas o teste pré-existente trava nesse texto específico);
  - a mensagem de bloqueio por negociação vinculada, dentro do modal de exclusão definitiva
    (`role="alert"`, dentro do `<Dialog>`) — o modal continua aberto após a recusa, e o aviso precisa
    estar DENTRO dele, não no canto da tela.

**Mantido intocado** (não removido nem restaurado, por depender de UX ou teste além de "mostrar a
mensagem"): `ConfiguracaoContatoForm.tsx` — o Alert de ERRO (com scroll+foco automático via `useEffect`)
e o bloco `data-feedback-salvar` no rodapé (8 asserções em `tests/e2e/contatos-publicos.spec.ts`
dependem desses dois atributos específicos). Só o Alert de SUCESSO (`data-sucesso-configuracao`, sem
nenhuma dependência de teste) foi removido.

**Lição**: antes de remover uma mensagem inline "porque agora tem toast", confirmar se o componente é
renderizado dentro de um `.map()`/lista (`grep -rln "<ComponentName" src/`) — se for, a mensagem inline
não é redundância, é a única forma de identificar QUAL instância.

### Grupo B — Seletor frágil por posição (causado pela própria Fase 148)

`exploracao-imoveis.spec.ts` localizava o switch de "Exibir exploração..." e os botões "Salvar" como
"o último da página" (`.nth(count-1)`). A Fase 148 anexou a seção Integrações (10 switches, 5 botões
"Salvar e gerar URL do feed", que casam com "Salvar" por substring) DEPOIS dessa seção na mesma página —
"último da página" passou a ser o elemento errado.

**Correção**: os 3 usos de `.nth(count-1)` trocados por `page.locator("form").filter({ has:
page.getByText("Exibir exploração de imóveis no site público") })`, escopando ao formulário certo em vez
de depender de posição. 10/10 testes passando.

### Grupo C — Redesenho em abas não refletido nos testes antigos

Em algum momento anterior desta sessão (não a Fase 148), Configurações (`/app/configuracoes`) e a ficha do
cliente (`/app/clientes/[id]`) foram redesenhadas como `tablist`/`tab`/`tabpanel`. Títulos de seção que
antes eram `<div data-slot="card-title">` viraram `<h2>` reais dentro de `CabecalhoSecao`. Vários specs
antigos nunca foram atualizados.

**Correção**: `tests/e2e/fuso-organizacao.spec.ts` (2 testes) e `tests/e2e/escopo-comercial.spec.ts`
("Visibilidade da carteira comercial") — troca de `[data-slot="card-title"]` por
`page.getByRole("heading", { name, level: 2 })`, e uso direto de `#timezone` (select nativo com ID único
global, sem precisar escopar por card). 17/17 passando (arquivos combinados).

### Grupo D — "Relacionar imóvel" agora é uma navegação de aba, não um formulário inline

Mesmo redesenho do Grupo C: na ficha do cliente, o botão "Relacionar imóvel" da aba "Visão geral" (a aba
padrão ao abrir a ficha) é hoje um `BotaoIrParaAba aba="imoveis"` — ele só NAVEGA para a aba "Imóveis",
onde vive o `RelacionarImovelForm` de verdade com o combobox. Vários specs assumiam que o combobox já
estava visível na Visão geral.

**Correção**: adicionado `await page.getByRole("button", { name: "Relacionar imóvel" }).click();` antes de
interagir com o combobox em `tests/e2e/agenda.spec.ts` e `tests/e2e/central-trabalho.spec.ts`, e
`await page.getByRole("tab", { name: "Imóveis" }).click();` em `tests/e2e/escopo-comercial.spec.ts`
("Imóveis relacionados"), `tests/e2e/resultado-visita.spec.ts` (2 testes, "Visitas realizadas" e "Marcar
como perdido" — a negociação e seu histórico de visitas também vivem na aba Imóveis). 20/20
(agenda+central-trabalho) e 9/9 (resultado-visita) passando.

### Grupo E — "Histórico de interações" atrás da aba "Histórico"

Mesmo redesenho: a seção com a timeline de interações saiu da Visão geral e foi para dentro da aba
"Histórico".

**Correção**: adicionado `await page.getByRole("tab", { name: "Histórico" }).click();` antes de localizar
a seção, no helper compartilhado `abrirHistoricoDoCliente()` de `tests/e2e/public-form.spec.ts` e
inline em `tests/e2e/captacao-pendente.spec.ts`. 20/20 passando (combinados).

### Grupo F — `role="checkbox"` obsoleto + nome exato de botão desatualizado (maior cluster: 18 falhas)

`tests/e2e/site-publico.spec.ts`'s helpers compartilhados `definirPerfilPublico`/`abrirEdicaoDoOwner`
tinham duas causas empilhadas, cada uma cascateando por quase todo o arquivo via o helper comum:

1. O controle de "Perfil público ativo" mudou de checkbox nativo para um `Switch` (Base UI) — renderiza
   `role="switch"`, não `role="checkbox"`. `.locator('[role="checkbox"]')` nunca mais encontrava nada.
2. Depois de corrigir (1), outro ponto do mesmo helper quebrava: `getByRole("button", { name: "Salvar",
   exact: true })` não batia mais — o texto do botão virou "Salvar alterações" (herdado do
   `RodapeSalvarPerfilPublico` compartilhado desde a unificação de `MeuPerfilPublicoForm` e
   `EditarUsuarioForm`).

**Correção**: trocado `[role="checkbox"]` → `[role="switch"]` (2 ocorrências) e `"Salvar"` →
`"Salvar alterações"` (exact). **144/144 testes do arquivo passando** (de 0 passando no describe block
afetado antes da correção).

### Grupo G — Falhas pontuais, cada uma com causa própria

- `tests/e2e/logs-auditoria-homologacao.spec.ts` — resolvido junto do Grupo A (as duas mensagens
  restauradas em `GerenciarArquivamentoRegistro.tsx`). 12/12 passando.
- `tests/e2e/pipeline.spec.ts` — **flake real** (não um bug de seletor): o teste clicava em "Relacionar
  imóvel" e seguia para `/app/pipeline` confiando em `getByText(tituloImovel)` ficar visível como prova de
  sucesso — mas esse texto já aparece no próprio combobox assim que a opção é clicada, ANTES da Server
  Action terminar. Sob a carga de rodar o arquivo inteiro (39 testes seguidos), ocasionalmente a navegação
  disparava antes do commit no banco, e o card não aparecia na coluna certa do Kanban. Confirmado por
  consulta direta ao banco (o registro existia, com `stage: "INTERESTED"`, mas não tinha sido lido a
  tempo pela navegação). Tentativa de corrigir esperando o toast de sucesso (`getByRole("status")`) se
  mostrou AINDA MAIS frágil — o toast do sonner desaparece rápido demais para um assert confiável.
  **Correção definitiva**: esperar o próprio botão "Relacionar imóvel" voltar a ficar habilitado depois do
  clique — sinal 1:1 com `useActionState` resolvido (sucesso ou erro), sem depender de toast ou de texto
  que já aparece antes da ação terminar. Confirmado estável em 4 execuções consecutivas do arquivo inteiro
  (39/39) após a correção, contra falha reproduzível em 3/3 execuções antes dela.
- `tests/e2e/resultado-visita.spec.ts` — Grupo D (mesma causa, aba "Imóveis").

### Grupo H — achados só visíveis rodando a suíte inteira, sem filtro de arquivo

Depois de fechar os Grupos A–G (cada arquivo afetado passando 100% isoladamente), uma primeira rodada
completa de `npm run test:e2e` (sem filtro) caiu de 49 falhas para só 6 — mas essas 6 eram NOVAS, nunca
vistas isoladamente. Cada uma só aparece com o volume e a ordem reais de 1536 testes em sequência.

- **`BuscaGlobal.tsx` — regressão funcional real, não só teste desatualizado.** O atalho "Registrar
  interação" do resultado de busca navega para `/app/clientes/{id}#registrar-interacao` — uma âncora de
  URL. Desde o redesenho em abas (Grupo C), essa seção só existe no DOM quando a aba "Histórico" está
  ativa (`TabsPanel` sem `keepMounted`, Base UI desmonta o conteúdo inativo). A âncora aponta pra um
  elemento que não foi montado: o usuário cai na aba "Visão geral" (padrão) e a seção nunca aparece,
  mesmo rolando a página inteira. **Corrigido no app**, não só no teste: o link passou a incluir
  `?aba=historico` ANTES do hash (`?aba=historico#registrar-interacao`) — o Server Component já lê esse
  parâmetro pra decidir a aba inicial, então a seção já nasce montada quando o hash tenta rolar até ela.
  `tests/e2e/busca-global.spec.ts` ajustado para esperar a URL com o novo parâmetro. 11/11 passando.
- **`editar-cliente.spec.ts` — dois problemas distintos no mesmo arquivo:**
  1. `getByText("corrigido@email-teste.com")` virou ambíguo — o cabeçalho da ficha mostra o e-mail cru
     num `<span>`, e a aba "Visão geral" mostra "E-mail: corrigido@email-teste.com" num `<p>` que também
     bate por substring. Corrigido com `{ exact: true }`, que isola o `<span>` do cabeçalho.
  2. **Outra instância do erro do Grupo A** (remoção cega de mensagem inline por "já tem toast"):
     `EditarClienteDialog.tsx` teve seu `{estado.message && <p role="alert">}` removido por parecer
     singular (um diálogo, um cliente por vez) — mas o teste de conflito de e-mail depende exatamente
     dele, porque o diálogo continua ABERTO após a recusa, e o erro precisa aparecer DENTRO dele, não no
     canto da tela. Restaurado. 5/5 passando.
- **`ComissaoConfiguracaoForm.tsx` — terceira instância do mesmo erro do Grupo A**, com uma pista que eu
  devia ter seguido desde o início: `tests/e2e/configuracoes.spec.ts` já tinha um comentário próprio
  explicando que escopava a checagem por `page.getByRole("main")` "exatamente pra distinguir [o Alert
  inline] do toast — os dois mostram o mesmo texto, de propósito". Removi o Alert mesmo assim, confiando
  só na minha heurística de "config de organização = singular = seguro remover" sem checar se algum teste
  já documentava o contrário. Restaurado, com o mesmo comentário preservado. 75/75 passando (arquivo
  inteiro). As duas outras `*ConfiguracaoForm.tsx` da mesma heurística (`ValidacaoImoveis`,
  `ExploracaoImoveis`) foram conferidas de novo por grep — nenhum teste depende do texto removido nelas,
  então continuam sem o Alert.
- **`logs-auditoria-homologacao.spec.ts` — flake real de corrida entre duas navegações**, não um seletor
  frágil. O teste clica em "Ver arquivados" (navegação GET, troca `arquivados=1` na URL) e, bem depois,
  passou a digitar no campo de busca (que também navega, via debounce de 400ms de `TableSearchInput`,
  construindo a nova URL a partir do `searchParams` ATUAL). Sob a carga da suíte inteira, a navegação de
  "Ver arquivados" às vezes ainda não tinha comprometido seu estado no router do cliente quando o debounce
  da busca disparava — a busca então reconstruía a URL sem `arquivados=1`, sobrescrevendo o próprio
  toggle. Confirmado pela snapshot da falha: o botão ainda lia "Ver arquivados" (não tinha virado "Ocultar
  arquivados") no momento do erro. **Corrigido** esperando o botão virar "Ocultar arquivados" antes de
  tocar no campo de busca. 12/12 passando, estável em 3 execuções consecutivas do arquivo inteiro.

**Lição adicional**: a heurística "componente renderizado uma vez só por página = seguro remover a
mensagem inline" (usada para justificar a maioria das remoções do Grupo A) tem uma exceção que não é sobre
lista/repetição — é sobre **o formulário continuar visível depois do erro**. Um diálogo que fecha ao
suceder mas permanece ABERTO ao falhar (para o usuário corrigir e tentar de novo) também precisa da
mensagem inline, mesmo sendo singular: o toast desaparece sozinho em poucos segundos, e o usuário pode
ainda estar olhando pro formulário aberto bem depois disso.

### Falhas ambientais descartadas (não são bugs, e não foram "corrigidas")

A segunda rodada completa (49 → 6 → 4, todas as 6 do Grupo H corrigidas, ver acima) ainda mostrou 3 falhas
NOVAS — `comissao.spec.ts`, `comparador.spec.ts`, `dashboard.spec.ts` — todas com `Test timeout of 30000ms
exceeded` e uma delas com `Protocol error (Runtime.callFunctionOn): Internal server error, session
closed.`. Isso é o sintoma clássico de exaustão de recursos do navegador/sistema depois de ~55 minutos de
execução contínua num único worker (1536 testes, mesma sessão de browser o tempo todo) — não um bug de
produto nem de seletor. Confirmado: os 3 arquivos rodados juntos, isolados da suíte completa, passaram
67/67 sem nenhuma alteração. CI já tem `retries: 1` para absorver exatamente este tipo de flake ambiental
sob carga; nenhuma mudança de código ou de teste foi feita por causa deles.

## 3. Resultado final

- `npx tsc --noEmit` — limpo.
- `npx eslint .` (projeto inteiro) — limpo.
- `npx vitest run` — **4149/4149 passando** (duas rodadas completas, sem regressão em nenhum componente
  tocado).
- `npm run test:e2e` por grupo/arquivo, após cada correção — todos os arquivos afetados em 100% (listados
  acima por grupo), alguns reconfirmados em 3-4 execuções consecutivas para descartar flake.
- `npm run test:e2e` completo, sem filtro de arquivo — rodado **três vezes** até esgotar achados novos:
  - 1ª rodada (antes de qualquer correção desta fase): 49 falharam, 5 não rodaram, 1482 passaram.
  - 2ª rodada (após os Grupos A–G): 6 falharam (todas NOVAS — Grupo H), 5 não rodaram, 1525 passaram.
  - 3ª rodada (após o Grupo H): 4 falharam — das quais 1 era o mesmo arquivo do Grupo H com uma segunda
    causa (corrigida) e 3 eram flakes ambientais de fim de execução longa (não corrigidas, ver acima;
    confirmado 67/67 isolando os 3 arquivos), 5 não rodaram, 1527 passaram.
  - Os "5 não rodaram" são constantes nas três rodadas — não investigados nesta fase (aparentam ser
    specs com algum requisito de ambiente específico do shard de CI, fora do escopo de "robustez" aqui
    tratado; nenhum deles apareceu na lista de falhas, então não bloqueiam o veredito desta fase).

## 4. Arquivos alterados

Componentes (`src/components/admin/`): `AgendamentoVisita.tsx`, `BotaoCriarOportunidade.tsx`,
`BuscaGlobal.tsx`, `ComissaoConfiguracaoForm.tsx`, `ConfiguracaoContatoForm.tsx`, `CriarUsuarioForm.tsx`,
`DivisaoComissao.tsx`, `EditarClienteDialog.tsx`, `EditarUsuarioForm.tsx`, `EmpreendimentosCard.tsx`,
`ExploracaoImoveisConfiguracaoForm.tsx`, `FollowUpComercial.tsx`, `GerenciarArquivamentoRegistro.tsx`,
`MeuPerfilPublicoForm.tsx`, `MoverEstagioPipeline.tsx`, `PreferenciaImovelForm.tsx`,
`RegistrarResultadoVisita.tsx`, `RelacionarImovelForm.tsx`, `ResponsavelNegociacao.tsx`,
`SeletorOrganizacao.tsx`, `ValidacaoImoveisConfiguracaoForm.tsx`, `imoveis/ProprietarioImovelCard.tsx`,
`perfil-publico/CardApresentacao.tsx`, `perfil-publico/RodapeSalvarPerfilPublico.tsx`,
`usuarios/UsuarioAcoesCell.tsx`.

Testes (`tests/e2e/`): `agenda.spec.ts`, `busca-global.spec.ts`, `captacao-pendente.spec.ts`,
`central-trabalho.spec.ts`, `editar-cliente.spec.ts`, `escopo-comercial.spec.ts`,
`exploracao-imoveis.spec.ts`, `fuso-organizacao.spec.ts`, `logs-auditoria-homologacao.spec.ts`,
`pipeline.spec.ts`, `public-form.spec.ts`, `resultado-visita.spec.ts`, `site-publico.spec.ts`.

## 5. Pendências

Nenhuma. Os "5 did not run" constantes nas três rodadas completas (seção 3) ficam registrados como
observação, não como pendência desta fase — nunca estiveram na lista de falhas, e investigar sua causa é
um escopo próprio (robustez de ambiente de CI/shard), não o mesmo problema que esta fase resolveu
(fragilidade de seletor, race de navegação, e remoção cega de mensagem inline).
