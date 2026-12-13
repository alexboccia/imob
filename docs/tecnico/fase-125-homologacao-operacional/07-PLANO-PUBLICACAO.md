# 07 — Plano de publicação controlada

Nenhum passo deste plano foi executado contra produção. Os passos marcados "testado localmente" foram de fato executados nesta ou em fases anteriores, em ambiente isolado.

## 1. Pré-requisitos

- [ ] Rotação da credencial Neon exposta (ver `10-CREDENCIAIS.md`) — decisão do proprietário, adiada para esta etapa.
- [ ] Decisão sobre publicar 120-D/E nesta janela ou aguardar (migrations pendentes, ver `11-MIGRATIONS.md`).
- [ ] Confirmação de que `UPSTASH_REDIS_REST_URL`/`TOKEN` estão configurados em produção (rate limiting).
- [x] Código homologado localmente — tsc/lint/build/testes aprovados (ver `15-TESTES.md`).

## 2. Verificação de credenciais

Ver `10-CREDENCIAIS.md`. Nenhuma credencial real foi acessada, impressa ou usada nesta fase.

## 3. Backup

Executar `scripts/backup-postgres.sh` contra a `DATABASE_URL` de produção **só depois** da rotação de credencial (nunca com a credencial exposta). Procedimento testado em ambiente local nesta fase — ver `08-BACKUP-NEON.md`.

## 4. Restauração

Validar a restauração do backup gerado no passo 3, em banco isolado (nunca sobre produção) — mesmo procedimento testado nesta fase, ver `09-RESTAURACAO.md`.

## 5. Migrations

Aplicar `20261013011821_add_platform_storage_cleanup_task` e `20261013175310_add_organization_default_commission_percent` via o Job de pre-deploy real (`scripts/migrate-deploy.ts`), nunca manualmente. Testado em 3 cenários isolados nesta fase — ver `11-MIGRATIONS.md`.

## 6. Build

`npm ci && npm run build` — mesmo processo já usado pela DigitalOcean (ver `docs/operations/deployment-runbook.md`). Testado nesta fase com variáveis fictícias (ver `16-SIMULACAO-PUBLICACAO.md`).

## 7. Deploy

Push em `main` dispara o auto-deploy da DigitalOcean App Platform. **Não executado nesta fase.**

## 8. Verificações pós-deploy

Seguir `docs/operations/deployment-runbook.md`, seção 5: deployment/CI → SHA servido → `npx prisma migrate status` → `/api/health` → diagnóstico profundo (R2/Resend) → Sentry sem pico de erro → smoke test manual (login, criar/editar imóvel, site público).

## 9. Monitoramento

Sentry (se configurado) + `/api/health` monitorado externamente (pendência já registrada em `docs/operations/production-checklist.md` — "ainda não configurado automaticamente por este projeto").

## 10. Rollback

Ver `17-ROLLBACK.md` e `docs/operations/rollback-runbook.md` — as duas migrations pendentes são puramente aditivas, logo um rollback de código (se necessário) seria seguro mesmo com elas já aplicadas.

## Dependências e pontos de decisão

1. Rotação de credencial (bloqueia os passos 3-5 reais).
2. Decisão de publicar 120-D/E nesta janela.
3. Confirmação de Upstash em produção.
4. Nenhuma decisão comercial (preço/billing) bloqueia este plano — ele é puramente técnico.

## Nenhuma execução real

Nenhum passo deste plano foi executado contra o ambiente de produção real nesta fase — todas as validações (migrations, backup, restore, build) foram feitas em ambientes locais descartáveis.
