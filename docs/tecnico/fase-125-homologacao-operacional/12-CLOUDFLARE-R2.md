# 12 — Cloudflare R2

## Prontidão operacional, por item

| Item | Estado | Evidência |
|---|---|---|
| Uploads | Pronto, publicado | `src/app/api/admin/upload/route.ts` — allowlist de MIME, magic bytes, rate limit |
| URLs | Pronto, publicado | `validarUrlMidiaOrganizacao` — origin exato + prefixo por organização |
| Headers | Pronto, publicado | `Content-Disposition: attachment` para PDF |
| Compressão | Implementada, **desativada** | `PROPERTY_IMAGE_COMPRESSION_ENABLED` ausente de todo `.env` — ver `17-ROLLBACK.md` para o que isso implica em caso de ativação futura |
| Retenção | Implementada, **não publicada** | `PlatformStorageCleanupTask.eligibleAt` = +30 dias, código local (120-D) |
| Outbox | Implementada, **não publicada** | `deletarOrganization` cria a tarefa antes de qualquer delete |
| Inventário | Implementado, **não publicado** | `orphan-inventory.ts`, `legacy-reprocess.ts` (120-E) |
| Exclusão | Manual, por Super Admin, **não publicada** | `processarTarefaLimpeza` — exige papel + confirmação por slug |
| Recuperação após falha | Implementada, **não publicada** | Trava expirada (10 min) recuperável, retentativas |

## Retenção de 30 dias — preservada

Reconfirmado nesta fase (código, não só documentação): `LIMIAR_TRAVA_EXPIRADA_MS` e `eligibleAt` inalterados desde a Fase 120. Nenhuma alteração.

## Execução manual pelo Super Admin — preservada

`processarTarefaLimpeza` continua exigindo `requirePlatformOperator()` + `temPapelPlataforma(..., PAPEIS_PLATAFORMA_TUDO)` + confirmação por slug digitado — reconfirmado, nenhuma alteração.

## Nenhuma exclusão real executada

Confirmado — toda validação de outbox/limpeza desta e das fases anteriores usou o mock de `@aws-sdk/client-s3` (nunca o Cloudflare real).

## Nenhuma ativação de compressão

Confirmado — a flag permanece ausente de todos os arquivos de ambiente deste repositório.

## Pendência real para publicação

120-D/E (outbox, inventário) continuam não publicadas — pendente de: credencial Neon rotacionada + backup real validado (ver `08-BACKUP-NEON.md`/`09-RESTAURACAO.md`) antes de aplicar a migration correspondente em produção.
