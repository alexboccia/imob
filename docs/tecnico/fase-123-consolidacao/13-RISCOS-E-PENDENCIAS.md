# 13 — Riscos e pendências

## Risco de segurança ainda existente (não resolvido por esta fase, nem pela Fase 122)

A credencial de produção do Neon foi exposta em chat duas vezes (2026-09-16 e 2026-10-13) e sua rotação permanece pendente, por decisão explícita do proprietário, para a etapa final de preparação do lançamento. **Esta exposição representa um risco de segurança real e atual** — qualquer pessoa com acesso ao histórico desta conversa teria a senha de produção. Nenhuma validação desta fase dependeu dessa credencial ou de qualquer acesso a produção; todas as validações de migration, seed e backup foram feitas exclusivamente contra Postgres local ou bancos descartáveis.

## Pendências herdadas da Fase 121/122 (não alteradas nesta fase)

| Pendência | Depende de |
|---|---|
| Rotação da credencial Neon | Decisão do proprietário — adiada para a preparação final de lançamento |
| Backup real de produção + restauração validada | Credencial rotacionada |
| Publicação das Etapas 120-D/E em produção | Backup real validado |
| Validação visual da compressão (120-B) com fotos reais | Amostra de fotos reais autorizadas |
| Preços/limites finais dos planos comerciais | Decisão comercial |
| Gating dos 10 módulos comerciais decorativos restantes | Mandato comercial explícito (como o que existia para o Pipeline) |
| Regra completa de cálculo de comissão | Decisão de produto |
| Modelo de billing (self-service vs. vendas assistidas) | Decisão de negócio |

## Risco técnico encontrado e corrigido nesta fase

Isolamento de teste entre `storage-cleanup.test.ts` (120) e `organization-delecao.test.ts` (122) — corrigido (ver `07-OUTBOX-R2.md`, `10-ESTABILIZACAO-E2E.md`, `11-REGRESSAO-COMPLETA.md`). Não é mais uma pendência.

## Risco técnico observado, não corrigido (ambiente, não produto)

Flake intermitente de `page.goto` na suíte E2E completa, sob carga sequencial prolongada (~20+ minutos, ~1500 testes, `workers: 1`). Observado em testes diferentes em cada ocorrência (Fase 120: `site-publico.spec.ts`; Fase 122: `primeira-dobra.spec.ts`); investigado nesta fase com evidência concreta de que não é causado por dependência de dados, ordem, ou rede externa (ver `10-ESTABILIZACAO-E2E.md`). Nenhuma ação de código foi aplicada — nenhuma evidência justifica uma mudança sem mascarar o problema. Risco classificado como **operacional de CI/ambiente local, não de produto**: em produção não há 1500 requisições sequenciais contra o mesmo processo.

## Nenhum achado P0 de segurança

Confirmado novamente nesta fase — a homologação conjunta de 120+122 não encontrou nenhuma falha de isolamento multi-tenant em dados reais.

## Pendências de decisão, não de execução

Todas as pendências de módulos comerciais, preços, regra de comissão e billing já estão registradas com a infraestrutura técnica pronta para receber a decisão quando ela vier — nenhuma delas bloqueia o funcionamento correto do que já está implementado.
