# 17 — Rollback

## Estratégia existente — revisada, nenhuma mudança necessária

`docs/operations/rollback-runbook.md` (pré-existente, mantido): rollback de código via `git revert` + push (nunca só o botão do painel, para manter `main` consistente); tabela de decisão por tipo de migration (aditiva = seguro; rename/drop = não seguro só com rollback de código); teste real documentado (migration de rename histórica, provado via `git worktree` que o código antigo quebra contra o schema novo).

## Aplicação às migrations pendentes desta sessão

As 2 migrations pendentes (`20261013011821_add_platform_storage_cleanup_task`, `20261013175310_add_organization_default_commission_percent`) são **puramente aditivas** (confirmado em `11-MIGRATIONS.md`) — pela própria tabela de decisão do runbook existente, um rollback de código para antes delas seria seguro mesmo com as migrations já aplicadas em produção (código antigo simplesmente ignora a tabela/coluna nova).

## Reversão do código

`git revert` dos commits que introduzem o Pipeline gate duplo, os 6 modelos tenant-scoped, ou a interface de comissão — todos seguros isoladamente, nenhum depende de uma migration destrutiva.

## Preservação de dados

Nenhuma das migrations desta sessão remove ou renomeia dado — um rollback de código nunca descartaria informação já gravada (ex.: um `defaultCommissionPercent` já configurado continuaria no banco, só não seria mais lido pela UI revertida).

## Backup e restauração

Ver `08-BACKUP-NEON.md`/`09-RESTAURACAO.md` — mecanismo validado, pronto para uso em caso de necessidade de rollback de dados (cenário mais raro, só se uma migration destrutiva futura exigir).

## Feature flags

`PROPERTY_IMAGE_COMPRESSION_ENABLED`/`LEGACY_REPROCESS_ENABLED` — se algo der errado após uma ativação futura, desativar a flag (sem redeploy de código) é o rollback mais rápido disponível, já pelo próprio desenho da feature.

## Interrupção de operações perigosas

`/platform/storage-cleanup` (quando publicado) — qualquer tarefa `EM_PROCESSAMENTO` que precise ser interrompida não tem um botão de cancelamento manual; a trava expira sozinha após 10 minutos (recuperação automática), e nenhuma operação de exclusão real é irreversível no período de retenção de 30 dias antes do processamento manual.

## Recuperação de uploads

Ver `docs/operations/r2-restore-runbook.md` (pré-existente) — versionamento de objeto no bucket ainda **"A CONFIRMAR"** no painel Cloudflare; sem ele, não há recuperação automática de um objeto sobrescrito/apagado.

## Validação pós-rollback

Mesma sequência do `deployment-runbook.md`: deployment/CI → SHA servido → `migrate status` → `/api/health` → smoke test manual.

## Limitação não presumida

**Reverter código nunca desfaz uma migration automaticamente** — reconfirmado como princípio central do runbook existente, nenhuma migration desta sessão exige isso (todas aditivas), mas o princípio permanece válido para qualquer migration futura.
