# 18 — Plano de publicação

Idêntico em estrutura ao plano da Fase 125 (`docs/tecnico/fase-125-homologacao-operacional/07-PLANO-PUBLICACAO.md`), atualizado para incluir a 3ª migration pendente.

## Sequência

1. **Rotação da credencial Neon** (pré-requisito, decisão do proprietário).
2. **Backup real** contra produção, com a credencial nova, validado (hash + `pg_restore --list`).
3. **Decisão**: publicar 120-D/E + a preparação da Demo nesta janela, ou aguardar.
4. **Migrations**: 3 pendentes (`platform_storage_cleanup_task`, `organization_default_commission_percent`, `organization_is_demo`), aplicadas via o Job de pre-deploy real (`scripts/migrate-deploy.ts`) — nunca manualmente.
5. **Build**: `npm ci && npm run build`, feito pela DigitalOcean.
6. **Deploy**: push em `main` dispara o auto-deploy.
7. **Verificação pós-deploy**: `docs/operations/deployment-runbook.md`, seção 5 — deployment/CI → SHA servido → `migrate status` → `/api/health` → diagnóstico profundo → Sentry → smoke test manual.
8. **Monitoramento**: Sentry + `/api/health` (configurar monitor externo, ainda pendente).
9. **Rollback**: `docs/operations/rollback-runbook.md` — as 3 migrations são aditivas, rollback de código seguro mesmo com elas aplicadas.

## Nenhuma execução real

Nenhum passo foi executado contra produção nesta fase.
