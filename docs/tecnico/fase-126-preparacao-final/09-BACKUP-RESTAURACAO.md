# 09 — Backup e restauração

## Revisão desta fase

Scripts (`scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`) revisados linha a linha — inalterados desde a Fase 125, nenhuma correção necessária.

## Execução real já realizada na Fase 125 — reconfirmada, não repetida

A Fase 125 já executou o ciclo completo (dump real de 5.181.373 bytes, hash SHA-256, restauração com 53/53 tabelas idênticas, `migrate status` confirmando o schema) contra o Postgres local — nenhuma credencial exposta foi usada. Esta fase não repetiu a execução (seria redundante sem nenhuma alteração nos scripts), mas reconfirmou que nada no código deles foi tocado.

## Preparação do backup real — inalterada

Procedimento documentado em `docs/tecnico/fase-125-homologacao-operacional/08-BACKUP-NEON.md`: rotacionar credencial → obter connection string sem pooling → exportar no ambiente da sessão → `BACKUP_CONFIRM=yes bash scripts/backup-postgres.sh` → validar hash antes de confiar.

## Não declarado como concluído sem execução real

**Nenhum backup de produção foi executado** — nem nesta fase, nem em nenhuma anterior. O que foi executado e verificado é o mecanismo, contra dados locais, repetidamente, com evidência real a cada vez.

## Nenhuma credencial exposta foi usada

Confirmado.
