# 01 — Correções de segurança

## Escopo desta fase

A auditoria da Fase 121 não encontrou nenhum achado P0 nem IDOR comprovado. O único achado de segurança com código a corrigir era estrutural (AUD-121-001, tratado em `02-ISOLAMENTO-MULTITENANT.md`). Os demais achados de segurança (AUD-121-007 rate limiting fail-open, AUD-121-009 CSRF em rotas REST, AUD-121-016 credencial exposta) são decisões/confirmações operacionais, não código a corrigir nesta fase — permanecem listados em `14-PENDENCIAS-LANCAMENTO.md`.

## O que foi feito

1. **AUD-121-001** — os 6 modelos de tenant fora da guarda automática de isolamento (`Development`, `PropertyAnalyticsEvent`, `PropertyInterestOffer`, `PropertyInterestParticipant`, `PropertyInterestParticipantPayment`, `PropertyPresentationMaterial`) entraram em `TENANT_SCOPED_MODELS` (`src/lib/prisma.ts`). Detalhe completo em `02-ISOLAMENTO-MULTITENANT.md`.

2. **Regressão real encontrada e corrigida durante a investigação**: ao aplicar a correção acima, `npm run test` revelou que `tests/integration/proposta-negociacao.test.ts` fazia 10 consultas diretas a `PropertyInterestOffer` sem `organizationId` explícito — nunca um problema antes porque o modelo não era protegido, e passou a ser recusado (fail-closed) depois da correção. Corrigido adicionando `organizationId` explícito em cada uma das 10 consultas do teste (nunca no código de produção, que já passava `organizationId` em todos os call sites reais auditados). Isto não é uma regressão de produto — é a suíte de testes tendo sido escrita contra um modelo que não tinha guarda nenhuma, e precisando se adequar à guarda nova.

## O que NÃO foi feito, e por quê

- **CSRF dedicado em rotas REST** (AUD-121-009): decisão de arquitetura de maior escopo (qual mecanismo, quais rotas), não uma correção pontual — registrada como pendência.
- **Confirmação de Upstash em produção** (AUD-121-007): não é código, é configuração de ambiente que só pode ser confirmada com acesso ao painel da DigitalOcean.
- **Rotação de credencial** (AUD-121-016): explicitamente fora de escopo desta rodada por decisão do proprietário.

## Testes

Ver `12-TESTES.md` para o detalhamento completo. Resumo: suíte unitária/integração 100% aprovada (3821 testes, 201 arquivos) após as correções acima; `npx tsc --noEmit` e `npm run lint` sem erros; `npm run build` aprovado.
