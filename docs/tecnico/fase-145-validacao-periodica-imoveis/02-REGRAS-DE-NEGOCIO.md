# 02 — Regras de negócio

## Invariante central

**Nenhuma resposta do proprietário altera o cadastro do imóvel
sozinha.** `src/lib/validacao-imovel/resposta.ts` (resposta do
proprietário) só escreve em `PropertyValidationRequest`. A ÚNICA via que
escreve em `Property` é `src/lib/validacao-imovel/aprovacao.ts`
(aprovação administrativa). Comprovado por teste funcional, não só por
leitura de código — ver `14-TESTES-E-HOMOLOGACAO.md`.

## Elegibilidade (automática)

- Imóvel precisa estar `AVAILABLE` ou `RESERVED`, não arquivado, com
  proprietário vinculado e com e-mail.
- Sem solicitação em curso (`AGUARDANDO_ENVIO`, `AGUARDANDO_PROPRIETARIO`,
  `AGUARDANDO_ANALISE`, **`FALHA_ENVIO`**).
- `FALHA_ENVIO` entra na lista de bloqueio de propósito: sem isso, a
  automação recriaria um lote novo a cada execução enquanto o provedor
  de e-mail estivesse fora do ar — achado durante a verificação
  funcional (ver `14-TESTES-E-HOMOLOGACAO.md`).
- Próxima elegibilidade = última validação CONCLUÍDA (`CONFIRMADO` ou
  `ATUALIZADO`) + periodicidade; para imóvel nunca validado, a
  referência é o mais recente entre o cadastro do imóvel e a ativação
  da automação (`OrganizationSettings.propertyValidationEnabledAt`) —
  evita que ativar a automação numa carteira antiga torne tudo elegível
  no mesmo instante.

## Agrupamento

Vários imóveis do mesmo proprietário sem solicitação em aberto entram
no MESMO lote/e-mail (`PropertyValidationBatch`), cada um com seu
próprio ciclo de vida (`PropertyValidationRequest`).

## Decisões do proprietário

`CONFIRMA_TUDO`, `PROPOE_ALTERACAO`, `VENDIDO`, `ALUGADO`,
`INDISPONIVEL`, `REMOVER_ANUNCIO`.

## Aplicação pela aprovação

| Decisão | Efeito ao aprovar |
|---|---|
| CONFIRMA_TUDO | Nenhuma mudança no imóvel — status vira `CONFIRMADO` |
| PROPOE_ALTERACAO | Aplica os campos aprovados (integral ou parcial) — status vira `ATUALIZADO` |
| VENDIDO | `Property.status = SOLD` |
| ALUGADO | `Property.status = RENTED` |
| INDISPONIVEL | `Property.status = INACTIVE` |
| REMOVER_ANUNCIO | Arquiva (`archivedAt`), **nunca exclui definitivamente** |

## Conflito de edição concorrente

Antes de aplicar qualquer campo, compara o valor ATUAL do imóvel contra
o `snapshotDados` (capturado na criação da solicitação). Se algum campo
tocado pela aprovação divergir, a aprovação é recusada com a lista
exata dos campos em conflito — nunca sobrescreve silenciosamente uma
edição manual feita nesse meio tempo.

## Rejeição

Nunca altera o imóvel. Exige justificativa. Registrada em
`justificativaRejeicao`.

## Corretor desativado

O `responsibleMemberId` da solicitação é uma CÓPIA do momento da
criação (não uma referência viva) — mesma convenção de
`PropertyInterest`/`ScheduledActivity`. Se o membro for desativado
depois, a solicitação continua existindo e aparecendo na listagem
administrativa (visível a qualquer gestor com `PAPEIS_GESTAO_CATALOGOS`,
não só ao responsável original) — não há um reencaminhamento automático
dedicado nesta fase.

## Multi-tenant

Toda consulta passa `organizationId` explícito (`PropertyValidationRequest`
está em `TENANT_SCOPED_MODELS`). `PropertyValidationBatch` é a EXCEÇÃO
deliberada (mesma exceção de `InviteToken`/`PasswordResetToken`): a
verificação do token precisa descobrir a organização a partir do próprio
token, antes de qualquer `organizationId` conhecido. Ver
`11-SEGURANCA-MULTI-TENANT.md` para a prova de que isso não abre uma
brecha.
