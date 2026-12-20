# 09 — Aprovação de alterações

`src/lib/validacao-imovel/aprovacao.ts:revisarValidacao`.

## Pré-condições verificadas sempre

- A solicitação precisa estar `AGUARDANDO_ANALISE` (nunca reprocessa uma
  já concluída/cancelada).
- O imóvel não pode estar arquivado desde a solicitação.

## Detecção de conflito (`detectarConflitos`)

Compara, campo a campo, o valor ATUAL do imóvel contra o
`snapshotDados` capturado na criação da solicitação — nunca contra a
proposta do proprietário (que é um terceiro valor). Se QUALQUER campo
que a aprovação tocaria divergir do snapshot, a aprovação inteira é
recusada, com a lista exata dos campos em conflito (valor do snapshot
× valor atual). Função pura, testada isoladamente
(`aprovacao.test.ts`).

## Aprovação integral vs. parcial

- Integral: aplica TODOS os campos presentes em
  `alteracoesPropostas` (exceto `observacoes`, que não é uma coluna).
- Parcial: aplica só os campos escolhidos pelo revisor — os demais
  permanecem como estavam. Não existe um terceiro status
  "parcialmente atualizado" no enum: `ATUALIZADO` cobre os dois casos,
  e o log de auditoria registra exatamente quais campos mudaram.

## Atomicidade

Atualização do imóvel + mudança de status da solicitação + log de
auditoria rodam na MESMA `$transaction` — se qualquer um falhar, os
três revertem juntos.

## Decisões de status

`VENDIDO`/`ALUGADO`/`INDISPONIVEL` mudam `Property.status`.
`REMOVER_ANUNCIO` arquiva (`archivedAt`/`archivedByMemberId`) — nunca
exclui definitivamente, mesma garantia de `arquivarImovel` existente.

## Rejeição

Nunca toca o imóvel. Exige justificativa (`justificativaRejeicao`).

## Confirmação sem alteração

Só válida quando `decisao === "CONFIRMA_TUDO"` — tentar "confirmar sem
alteração" numa solicitação que propôs mudança é recusado
explicitamente (erro claro, não um comportamento silencioso).

## O que falta (ver `16-RELATORIO-FINAL.md`)

- Não há um fluxo de "forçar aprovação mesmo com conflito" — o revisor
  precisa reabrir e reavaliar manualmente.
- Corretor desativado: a solicitação continua visível a qualquer
  gestor, mas não há reencaminhamento automático dedicado.
