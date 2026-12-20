# 17 — Estabilização final (continuação de 00-16)

Este documento REGISTRA, sem substituir nada anterior: os arquivos 00 a
16 continuam válidos como histórico das decisões da primeira entrega
(commits `fcc09c4`, `7c54991`, `da36cc1`). Aqui está o que mudou nesta
rodada de estabilização.

## 1. Bug de hidratação — causa raiz encontrada e corrigida

Investigação completa com o erro NÃO minificado do React (modo dev,
`--webpack`, num `git worktree` isolado para não interferir no `next
dev` do usuário):

```
In HTML, <form> cannot be a descendant of <form>.
This will cause a hydration error.
```

**Causa raiz**: `ImovelForm.tsx` envolvia a página inteira num único
`<form action={formAction}>`. Dentro dele, via o slot
`acoesArquivamento`, outros componentes renderizavam o PRÓPRIO `<form>`:
`GerenciarArquivamentoRegistro` (Arquivar/Restaurar, já existia antes da
Fase 145) e `SolicitarValidacaoButton` (novo nesta fase). `<form>` dentro
de `<form>` é HTML inválido — o navegador reorganiza o aninhamento
sozinho ao fazer parse, de um jeito que não bate com a árvore que o
React esperava hidratar. Resultado: cliques que silenciosamente não
submetiam nada, sem nenhum erro visível no uso normal (só visível com o
erro não minificado do modo dev).

**Confirmado como PRÉ-EXISTENTE**: reproduzido de forma idêntica na
versão do código anterior à Fase 145 (commit `d52a210`), isolando
temporariamente a mudança desta fase.

**Correção** (`ImovelForm.tsx` + `BotaoSalvarImovel.tsx`):
`CabecalhoEdicaoImovel` (que carrega `acoesArquivamento`) saiu de dentro
do `<form>` para antes dele. O botão "Salvar alterações" do cabeçalho
passou a usar o atributo HTML `form` (via a nova prop `formId` de
`BotaoSalvarImovel`) para continuar submetendo o formulário certo apesar
de não ser mais um descendente dele no DOM — e recebe o `pending` direto
do `useActionState` do componente pai (`pendenteExterno`), já que
`useFormStatus()` não funcionaria fora da árvore do `<form>`.

**Validado**:
- Modo dev (`--webpack`, sem minificação) — zero erros de página.
- Build de produção real (`next start`, Turbopack, mesmas condições do
  bug original) — zero erros de página.
- Clique real em cada botão: Solicitar validação, Arquivar, Restaurar,
  Salvar alterações (cabeçalho, via o atributo `form`), Excluir
  definitivamente (modal abre corretamente) — todos produzem o efeito
  esperado (toast real, banco atualizado).

## 2. Testes permanentes de regressão (novo)

`tests/e2e/hidratacao-ficha-imovel.spec.ts` — 2 testes:
- Clica em cada um dos 5 botões citados acima numa única sequência e
  falha se QUALQUER `pageerror` (inclusive um `<form>` aninhado novo que
  venha a ser introduzido no futuro) aparecer durante o fluxo inteiro.
- Prova estrutural direta (`document.querySelectorAll("form")` +
  `Node.contains`): nenhum `<form>` pode ser descendente de outro.

Exige uma fixture nova (`IDS_E2E.imovelValidacaoOrgA`/
`pessoaProprietarioValidacaoOrgA`, em `prisma/seed-e2e.ts` e
`tests/e2e/helpers.ts`) — um imóvel com proprietário+e-mail, dedicado,
nunca compartilhado com `logs-auditoria-homologacao.spec.ts` (que já
arquiva/exclui a própria fixture).

**Regressão encontrada e corrigida nos testes JÁ EXISTENTES** (não
causada pela Fase 145, exposta ao rodar `logs-auditoria-homologacao.spec.ts`
pela primeira vez nesta sessão): os toasts de Arquivar/Restaurar
(adicionados numa fase anterior desta sessão, `useActionToast`)
duplicavam a mensagem inline já existente (`role="status"`), tornando
`getByText(...)` ambíguo. Corrigido escopando os seletores.

## 3. Cobertura permanente da lógica de negócio (substituiu os scripts manuais)

**78 novos testes de integração** (`tests/integration/validacao-imoveis-*.test.ts`),
seguindo o padrão JÁ ESTABELECIDO no projeto (`criarCenario`/
`criarImovel`/`criarPessoa` de `src/test/fixtures.ts`, mock de `resend`
igual a `organizacao-demo-email.test.ts`) — contra o banco de teste
REAL (`imoveis_test`), nunca mockando o Prisma. Rodam em TODA execução
de `npx vitest run`, não são scripts manuais.

| Arquivo | Cobre |
|---|---|
| `validacao-imoveis-solicitacao.test.ts` (10) | Sem proprietário/e-mail, imóvel arquivado, snapshot, agrupamento por proprietário (mesmo dono vs. dono diferente), duplicidade, falha de envio, bloqueio da Demo, isolamento multi-tenant |
| `validacao-imoveis-token-e-resposta.test.ts` (11) | Token inexistente/expirado/usado/revogado, consumo atômico, cross-tenant (sem consumir o token), acesso indevido a requestId de outro lote, invariância (Property nunca muda), reutilização, auditoria |
| `validacao-imoveis-aprovacao.test.ts` (10) | Aprovação integral/parcial, rejeição nunca altera o imóvel, confirmar sem alteração (só com CONFIRMA_TUDO), status (VENDIDO), arquivamento (REMOVER_ANUNCIO, nunca exclusão), conflito de edição concorrente, reprocessamento bloqueado, atomicidade+auditoria, isolamento multi-tenant |
| `validacao-imoveis-automacao.test.ts` (9) | Automação desligada, periodicidade 30 e 180 dias (limites exatos), sem disparo em massa na ativação, idempotência, agrupamento, bloqueio da Demo, lembrete com rotação de token, expiração |
| `validacao-imoveis-rota-automacao.test.ts` (6) | Autenticação da rota (sem segredo configurado, sem header, header errado, tamanho diferente, header certo, resposta nunca vaza o segredo) |

Mais as `aprovacao.test.ts` (32 — pure functions) e demais unitários já
existentes da primeira entrega.

### Dois bugs REAIS adicionais encontrados por esta cobertura (nenhum pego por tsc/lint)

1. **`expirarSolicitacoesVencidas` nunca tinha funcionado** —
   `PropertyValidationRequest.updateMany` sem `organizationId` (correto:
   é uma varredura cross-tenant por natureza, igual à automação), mas
   usava o client `prisma` guardado, que SEMPRE lança nesse caso.
   Corrigido trocando para `prismaPlatform` — mesma exceção já
   documentada para a varredura de organizações com automação ativa.
2. O cleanup do seed de e2e (`prisma/seed-e2e.ts`) precisou aprender a
   apagar `PropertyValidationBatch`/`PropertyValidationRequest` ANTES do
   `Person.deleteMany` geral — sem isso, rodar a suíte duas vezes
   seguidas quebrava com violação de FK (um lote órfão da rodada
   anterior bloqueando a limpeza do proprietário).

### O que ainda não é coberto por teste permanente

- Fluxo completo com e-mail de verdade entregue por um provedor real
  (o mock de `resend` prova a INTENÇÃO de envio, nunca a entrega
  efetiva — isso exigiria um ambiente de teste do Resend, fora do
  escopo).
- Concorrência real (duas requisições simultâneas de verdade,
  paralelas) — os testes de idempotência provam "rodar duas vezes em
  sequência", não uma corrida de fato simultânea.

## 4. Infraestrutura de automação — revisão final

### Comparação de alternativas (mantida de 10-AUTOMACAO-E-LEMBRETES.md, confirmada)

DigitalOcean App Platform Scheduled Job continua a recomendação: sem
custo adicional conhecido além do próprio runtime do Job (mesmo
mecanismo já em uso pelo Job de pre-deploy), sem introduzir serviço
novo, gerenciado pela mesma plataforma.

### Procedimento exato, tela por tela (ação do PROPRIETÁRIO DA CONTA — não posso realizar isto sem acesso ao painel)

1. Acesse https://cloud.digitalocean.com/apps e abra o app deste
   projeto.
2. Na aba **"Components"**, clique em **"Create"** → **"Create
   Resource From Source Code"** (ou o botão equivalente de adicionar
   componente).
3. Escolha o tipo **"Job"**.
4. Em **"Job Trigger"**, selecione **"Scheduled"** (não "Pre-Deploy",
   que é o já usado pelo `scripts/migrate-deploy.ts`).
5. Defina o **Run Command**: um `curl` simples, por exemplo:
   ```
   curl -X POST https://www.syntaks.com.br/api/jobs/validacao-imoveis \
     -H "x-cron-secret: ${VALIDACAO_IMOVEIS_CRON_SECRET}"
   ```
   (ajustar o domínio para o canônico de produção).
6. Em **"Schedule"**, defina a frequência — recomendação: diária, um
   horário de baixo tráfego (ex.: 03:00 America/Sao_Paulo). Rodar mais
   de uma vez por dia não cria duplicidade (a proteção contra
   duplicidade já impede um segundo lote para o mesmo imóvel), só não
   agrega nenhum valor a mais.
7. Em **"Environment Variables"** do componente do Job, adicione
   `VALIDACAO_IMOVEIS_CRON_SECRET` com um valor forte e aleatório
   (ex.: gerado localmente com `openssl rand -hex 32`) — **o mesmo
   valor precisa estar configurado também nas variáveis de ambiente do
   componente WEB** (o app em si), em "Settings" → "App-Level
   Environment Variables", para a rota conseguir validar o header.
   Não compartilhe esse valor pelo chat — gere e cole direto nos dois
   lugares pelo próprio painel.
8. Salve e implante. A DigitalOcean reconstrói/reimplanta o app com o
   Job novo.
9. Para confirmar que funcionou: acompanhe os logs do Job (aba
   "Runtime Logs" do componente) na primeira execução agendada, ou
   dispare manualmente pela própria interface da DO (se houver um botão
   de "Run now"/"Trigger") e confira a resposta (deve ser um JSON com
   `"ok": true` e os contadores).

### Monitoramento e tratamento de falhas

- A rota já loga um resumo estruturado (`logger.info`) a cada execução
  bem-sucedida, e `logger.error` em qualquer falha — visíveis nos
  "Runtime Logs" do app (componente web) e/ou do Job, dependendo de
  qual registra a chamada.
- Falha de UMA organização (ex.: erro ao buscar imóveis elegíveis)
  nunca derruba as demais — isolado por organização, registrado
  individualmente no resumo (`organizacoesComErro`).
- Falha total da rota (exceção não tratada) devolve HTTP 500 com um
  corpo genérico (`{"ok": false, "erro": "Falha no processamento."}`) —
  nunca vaza detalhe interno.

### Limites de processamento (já implementados em código)

- Até 50 imóveis processados por organização por execução
  (`MAX_IMOVEIS_POR_ORGANIZACAO_POR_EXECUCAO`).
- Até 200 lembretes por execução (`MAX_LEMBRETES_POR_EXECUCAO`).
- Nenhum teto de organizações por execução (são, tipicamente, poucas
  dezenas no máximo — não há sinal de que isso vá precisar de um teto
  nesta escala).

### Procedimento de desativação emergencial

Dois níveis, do mais rápido ao mais lento:

1. **Imediato, sem deploy**: apagar/invalidar
   `VALIDACAO_IMOVEIS_CRON_SECRET` da variável de ambiente do
   componente WEB (não precisa remover o Job) — toda chamada passa a
   receber 401 instantaneamente, sem reiniciar nada.
2. **Desativar o Job em si**: no painel, editar o componente do Job e
   trocar o trigger de volta para nenhum agendamento, ou excluir o
   componente.
3. **Por organização**: desligar `propertyValidationEnabled` em
   `/app/configuracoes` daquela organização especificamente — não
   precisa de nenhuma ação de infraestrutura, é uma ação dentro do
   próprio produto.

### Status desta configuração nesta sessão

**NÃO configurada.** Não tenho acesso funcional ao painel da
DigitalOcean nesta sessão (`doctl` sem token válido, confirmado
repetidas vezes). Aguardando o proprietário da conta seguir o
procedimento acima.

## 5. Situação do deploy — investigação final

Confirmado nesta sessão: **sem acesso funcional a `doctl` nem `gh`**
(ambos retornam erro de autenticação/token inválido, mesmo após
múltiplas tentativas ao longo de toda a sessão). Não consigo:

- Confirmar qual foi o último commit efetivamente publicado.
- Ler logs de build/pre-deploy da DigitalOcean.
- Verificar o estado do Job `imob2`.
- Confirmar migrations pendentes do lado de produção.

**O que PUDE confirmar, de fora**: `https://www.syntaks.com.br/` e
`https://demo.syntaks.com.br/` respondem `200` normalmente — a
aplicação está no ar e saudável, o que quer que esteja publicado.
Não há como, só por fora, confirmar QUAL commit está servindo essas
respostas sem uma rota/fingerprint específico — e nenhuma página
pública reflete as mudanças desta fase (o módulo novo é
`/app/validacao-imoveis`, atrás de login).

**Ação necessária do proprietário** (não delegável, ação exclusiva do
dono da conta):

1. Acesse https://cloud.digitalocean.com/apps → o app deste projeto.
2. Aba **"Activity"** (ou "Deployments"): confira o commit do ÚLTIMO
   deploy com status "Live"/"Active" — compare com `da36cc1` (Fase
   144 + toggle de redes sociais) e, depois do push desta fase,
   com o novo commit desta estabilização.
3. Se houver um deploy "Pending"/"Building" preso há muito tempo (mais
   de ~15-20 min é um sinal real de problema, não só lentidão): abra
   os logs dele (ícone de detalhe) e procure por erro de build ou de
   pre-deploy (`scripts/migrate-deploy.ts` — migrations).
4. Se estiver preso ou com erro: o botão **"Force Rebuild and
   Deploy"** (geralmente no canto superior direito da própria tela do
   app) já resolveu situações assim antes, nesta mesma sessão.
5. Antes de aplicar QUALQUER migration pendente em produção: confirmar
   que existe um backup recente (a DigitalOcean Managed Database, se
   for o caso, tem backups automáticos — confira a retenção nas
   configurações do banco) e que ele é restaurável — não posso validar
   isso de fora.

## 6. Publicação desta estabilização

Commit `3f2b644e6b61327d86046ffd3641740e50f267f1`, enviado para
`origin/main` (`da36cc1..3f2b644`). Ver seção 7 abaixo para o que foi e
não foi possível concluir quanto à publicação EFETIVA na DigitalOcean.

## 7. Veredito atualizado

Tudo que dependia só de código está **concluído e testado de verdade**:
causa raiz do bug de hidratação corrigida (não contornada), cobertura
permanente substituindo os scripts manuais, dois bugs reais adicionais
encontrados e corrigidos por essa própria cobertura, documentação da
automação completa com o procedimento exato tela por tela.

**O veredito literal "implementada, estabilizada, testada e homologada
em PRODUÇÃO" continua não podendo ser declarado honestamente nesta
sessão** — dois itens dependem exclusivamente de ação do proprietário
da conta, fora do alcance de qualquer ferramenta disponível aqui:
(1) confirmar/destravar o deploy na DigitalOcean, e (2) configurar o
Scheduled Job pelo painel. Nenhum dos dois é um problema de código.

Continuo as demais atividades (código, testes, documentação) de forma
independente, como autorizado, e já apresentei o procedimento exato
para as duas ações pendentes acima.
