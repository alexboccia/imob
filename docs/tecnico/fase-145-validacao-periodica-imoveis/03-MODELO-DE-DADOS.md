# 03 — Modelo de dados

Duas migrations, ambas aditivas (`CREATE TYPE`/`CREATE TABLE`/
`ADD COLUMN ... DEFAULT`, nenhum `DROP`, nenhum backfill):

- `20261220024155_fase_145_validacao_imoveis`
- `20261220033007_fase_145_d_enabled_at`

## OrganizationSettings (campos novos, todos com default seguro)

| Campo | Tipo | Default | Propósito |
|---|---|---|---|
| `propertyValidationEnabled` | Boolean | `false` | Liga/desliga a automação |
| `propertyValidationIntervalDays` | Int | `30` | Periodicidade (30–180, livre) |
| `propertyValidationReminderEnabled` | Boolean | `false` | Liga/desliga lembrete |
| `propertyValidationReminderDays` | Int | `7` | Prazo do lembrete (7 ou 15) |
| `propertyValidationEnabledAt` | DateTime? | `null` | Piso de elegibilidade — quando a automação foi ligada pela última vez |

## PropertyValidationBatch (o ENVIO)

```
id, organizationId, ownerId (Person), origin (MANUAL|AUTOMATIC),
tokenHash (único, sha256), expiresAt, usedAt?, createdAt, sentAt?,
reminderSentAt?
```

Um token, um e-mail, um proprietário. **Fora de `TENANT_SCOPED_MODELS`**
de propósito — ver `02-REGRAS-DE-NEGOCIO.md` e `11-SEGURANCA-MULTI-TENANT.md`.

## PropertyValidationRequest (o IMÓVEL dentro do envio)

```
id, organizationId, batchId, propertyId, responsibleMemberId?,
status (enum), snapshotDados (Json), decisao? (enum),
alteracoesPropostas? (Json), justificativaRejeicao?, respondedAt?,
reviewedAt?, reviewedByMemberId?, createdAt, updatedAt
```

Dentro de `TENANT_SCOPED_MODELS` normalmente — por essa altura o
`organizationId` já é conhecido (o batch já foi verificado).

## Enums

- `PropertyValidationOrigin`: `MANUAL`, `AUTOMATIC`.
- `PropertyValidationStatus`: `AGUARDANDO_ENVIO`, `AGUARDANDO_PROPRIETARIO`,
  `AGUARDANDO_ANALISE`, `CONFIRMADO`, `ATUALIZADO`, `REJEITADO`,
  `EXPIRADO`, `CANCELADO`, `FALHA_ENVIO`.
- `PropertyValidationDecisao`: `CONFIRMA_TUDO`, `PROPOE_ALTERACAO`,
  `VENDIDO`, `ALUGADO`, `INDISPONIVEL`, `REMOVER_ANUNCIO`.

## Índices

- `PropertyValidationBatch`: `@@unique(tokenHash)`,
  `@@index([organizationId, ownerId])`, `@@index([expiresAt])` (varredura
  de expiração/lembrete).
- `PropertyValidationRequest`: `@@index([organizationId, status])`
  (listagem administrativa e checagem de duplicidade),
  `@@index([organizationId, propertyId])`.

## Validação em bancos isolados

Aplicada e validada em:
- Banco de desenvolvimento local (`imoveis`) via `prisma migrate dev`.
- Banco de teste local (`imoveis_test`, usado pela suíte de
  integração/e2e) via `prisma migrate deploy`.
- **Nunca aplicada em produção** — ver `13-MIGRATIONS.md`.
