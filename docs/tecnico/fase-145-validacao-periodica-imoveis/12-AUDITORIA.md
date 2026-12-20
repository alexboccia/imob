# 12 — Auditoria

Reaproveita `src/lib/activity-log.ts` integralmente — nenhum mecanismo
novo.

## Eventos registrados

| Ação (`action`) | Entidade | Quando |
|---|---|---|
| `solicitado_manual` | `PropertyValidationBatch` | Botão na ficha do imóvel |
| `solicitado_automatico` | `PropertyValidationBatch` | Job periódico |
| `respondido_proprietario` | `PropertyValidationRequest` | Submissão da página pública (`userId: null` — ação do proprietário, sem conta) |
| `confirmado_sem_alteracao` | `PropertyValidationRequest` | Aprovação administrativa, decisão CONFIRMA_TUDO |
| `rejeitado` | `PropertyValidationRequest` | Aprovação administrativa, rejeição |
| `validacao_aprovada_campos` | `Property` | Aprovação integral/parcial de `PROPOE_ALTERACAO` — payload com antes/depois (`diffAuditavel`) de cada campo aplicado |
| `validacao_aprovada_status` | `Property` | Aprovação de VENDIDO/ALUGADO/INDISPONIVEL — antes/depois do status |
| `validacao_aprovada_remocao` | `Property` | Aprovação de REMOVER_ANUNCIO |

## Atomicidade

Todo registro de auditoria desta fase roda DENTRO da mesma
`$transaction` da operação que descreve (criação do lote, aprovação) —
se o log falhar, a operação inteira reverte junto (mesmo padrão de
`atualizarImovel` já existente).

## Retenção e dados pessoais

`snapshotDados`/`alteracoesPropostas` guardam só campos do IMÓVEL
(preço, área, características) — nunca dados do proprietário além do
necessário para a solicitação em si (nome/e-mail ficam em `Person`,
não duplicados no log). Nenhuma política de retenção/expurgo
automático foi criada nesta fase — os registros de
`ActivityLog`/`PropertyValidationRequest` seguem a mesma política (ou
ausência dela) do resto do produto.

## Verificado por teste funcional

Payload exato do log de aprovação conferido no ciclo de homologação
completo (ver `14-TESTES-E-HOMOLOGACAO.md`): `{"priceAntes":"401000",
"priceDepois":"375000"}`.
