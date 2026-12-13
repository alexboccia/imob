# 13 — DigitalOcean

## Configuração de deploy — revisada, nenhuma mudança

`docs/operations/deployment-runbook.md` (pré-existente, mantido sem alteração — permanece preciso):

- **Build**: `npm ci && npm run build`, feito pela própria DO a partir do source.
- **Start**: `next start`, implícito pela configuração do App Platform.
- **Migrations**: Job de pre-deploy `imob2` roda `npx tsx scripts/migrate-deploy.ts` — confirmado nesta fase que o script continua se comportando exatamente como documentado (ver `11-MIGRATIONS.md`, Cenário C).
- **Health checks**: `/api/health` (`SELECT 1`, não valida schema — limitação conhecida e deliberada, documentada no próprio runbook).

## Variáveis de ambiente — checklist reconfirmado

Lista completa em `10-CREDENCIAIS.md`. Nenhuma variável nova é exigida pelas Fases 122-124.

## Logs

Sentry (se configurado) + logs estruturados em JSON (`src/lib/logger.ts`), sem segredo em nenhum campo (allowlist de tags).

## Feature flags

`PROPERTY_IMAGE_COMPRESSION_ENABLED`/`LEGACY_REPROCESS_ENABLED` — ambas ausentes, logo desativadas por padrão (comparação estrita `=== "true"`).

## Estratégia de rollback

Ver `17-ROLLBACK.md` e `docs/operations/rollback-runbook.md` (pré-existente).

## Riscos de indisponibilidade

- **Já documentado e mitigado**: ausência de `migrate deploy` no pipeline — corrigido antes desta sessão (ver histórico no próprio runbook, seção 3.1).
- **Risco residual já registrado**: `/api/health` não valida schema — decisão deliberada (o Job de pre-deploy já garante schema correto antes do boot, tornando essa validação redundante).
- **Risco não confirmável desta sessão**: a configuração real do Job `imob2` não está versionada (`.do/app.yaml` não existe) — limitação de auditoria já registrada no runbook, não nova.

## `.do/app.yaml` — ausência confirmada, não corrigida

Confirmado nesta fase (busca recursiva): não existe `app.yaml` versionado. Esta é uma lacuna de rastreabilidade já conhecida (Fase 121), não corrigida nesta fase — corrigi-la exigiria acesso ao painel/API da DigitalOcean (`doctl apps spec get`), que esta sessão não tem.

## Procedimento de publicação

Ver `07-PLANO-PUBLICACAO.md`.

## Nenhuma modificação real

Confirmado — nenhum acesso ao painel ou API da DigitalOcean foi feito nesta fase; nenhum deploy foi executado.
