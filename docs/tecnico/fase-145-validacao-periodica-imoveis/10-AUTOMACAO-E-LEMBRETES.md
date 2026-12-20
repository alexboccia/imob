# 10 — Automação e lembretes (Fase 145-D)

## O que existe em código

`src/lib/validacao-imovel/servico.ts`:

- `listarImoveisElegiveis(organizationId, agora)` — leitura pura,
  aplica a regra de elegibilidade (`elegibilidade.ts`) contra os
  imóveis reais da organização. Teto de
  `MAX_IMOVEIS_POR_ORGANIZACAO_POR_EXECUCAO = 50` por organização por
  execução.
- `processarOrganizacaoAutomatica(organizationId, agora)` — agrupa por
  proprietário, cria um lote por proprietário
  (`criarLoteEEnviar`, MESMA função usada pela solicitação manual — ver
  `05-SOLICITACOES-E-TOKENS.md`). Erro de UM proprietário nunca derruba
  os demais (try/catch por proprietário, logado).
- `processarOrganizacoesComAutomacaoAtiva(agora)` — varre TODAS as
  organizações com `propertyValidationEnabled = true`
  (via `prismaPlatform`, client sem a guarda de tenant — única consulta
  legitimamente cross-tenant desta fase, ver `11-SEGURANCA-MULTI-TENANT.md`).
- `enviarLembretesPendentes(agora)` — lotes enviados há
  `propertyValidationReminderDays` dias, sem resposta
  (`usedAt: null`), sem lembrete ainda (`reminderSentAt: null`).
  **Rotaciona o token** (gera um novo, sobrescreve `tokenHash` do MESMO
  lote) — só o hash do token original foi persistido, então não há
  como reenviar o MESMO link; o link antigo passa a responder
  "inválido" a partir do lembrete. Teto de
  `MAX_LEMBRETES_POR_EXECUCAO = 200`.
- `expirarSolicitacoesVencidas(agora)` — marca `AGUARDANDO_PROPRIETARIO`
  como `EXPIRADO` quando o lote já passou do `expiresAt`.

## Rota de disparo

`POST /api/jobs/validacao-imoveis` — protegida por segredo
(`VALIDACAO_IMOVEIS_CRON_SECRET`, comparação em tempo constante via
`timingSafeEqual`, header `x-cron-secret`). Chama as três funções acima
em paralelo, devolve um resumo agregado (lotes criados, imóveis
incluídos, organizações com erro, lembretes, expiradas) e loga via
`logger.info`/`logger.error`.

## O que NÃO existe — ação de infraestrutura pendente

**Não existe cron/worker neste projeto, e não dava para criar um só com
código.** A rota acima é o PROCESSAMENTO; falta o DISPARO periódico.
Alternativas avaliadas:

| Alternativa | Custo | Segurança | Confiabilidade | Complexidade operacional |
|---|---|---|---|---|
| DigitalOcean App Platform — Scheduled Job | Incluído no plano atual (mesmo mecanismo do Job de pre-deploy já em uso, só que tipo "Scheduled" em vez de "Pre-Deploy") | Alta — roda dentro da mesma infraestrutura, variável de ambiente já gerenciada pela plataforma | Alta — gerenciado pela própria DO | Baixa — configuração no painel, nenhum serviço novo |
| Agendador externo (ex.: GitHub Actions `schedule`, cron-job.org) chamando a rota via HTTPS | Grátis a baixo custo | Precisa expor o segredo a um serviço de terceiros | Depende da disponibilidade do serviço externo | Média — mais um ponto de falha fora do controle do projeto |
| Fila/worker próprio (ex.: BullMQ + Redis) | Exige um serviço de Redis dedicado (custo adicional) | Alta, mas mais código para manter | Alta | Alta — infraestrutura nova, fora do que o projeto já opera |

**Recomendação**: DigitalOcean App Platform Scheduled Job — mesmo
padrão já usado pelo Job de pre-deploy, sem custo adicional conhecido,
sem introduzir um serviço novo. **Decisão final cabe ao dono da conta.**

### Procedimento exato (ação do proprietário, fora deste código)

1. Painel da DigitalOcean → App Platform → app do projeto.
2. Adicionar um componente do tipo "Job".
3. Tipo de execução: "Scheduled" (não "Pre-Deploy").
4. Comando: uma chamada HTTP à rota (ex.: via `curl -X POST
   https://<domínio>/api/jobs/validacao-imoveis -H "x-cron-secret:
   $VALIDACAO_IMOVEIS_CRON_SECRET"`) — ou, se o App Platform suportar,
   configurar o Job para rodar um script `curl` simples.
5. Periodicidade sugerida: diária (a elegibilidade já é calculada por
   dia; rodar mais de uma vez por dia não cria duplicidade, graças ao
   bloqueio de solicitação em aberto, mas também não adianta nada).
6. Configurar `VALIDACAO_IMOVEIS_CRON_SECRET` como variável de ambiente
   do Job (um segredo forte, gerado uma vez).

Sem esse passo, a automação simplesmente nunca dispara — nenhuma
organização corre risco de receber e-mails automáticos até essa
configuração existir.

## Idempotência e controle de concorrência

A proteção de duplicidade é a MESMA do fluxo manual (nenhuma segunda
estrutura): nenhum imóvel com solicitação em aberto entra na lista de
elegíveis. Rodar o job duas vezes seguidas nunca cria um segundo lote
para o mesmo imóvel — comprovado por teste funcional (ver
`14-TESTES-E-HOMOLOGACAO.md`).
