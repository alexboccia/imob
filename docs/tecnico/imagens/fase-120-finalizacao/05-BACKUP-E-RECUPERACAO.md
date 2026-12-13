# 05 — Backup e recuperação (scripts aperfeiçoados)

## Status: SCRIPTS APERFEIÇOADOS E RETESTADOS LOCALMENTE — RESTAURAÇÃO CONTRA PRODUÇÃO REAL CONTINUA NÃO COMPROVADA

**Confirmado nesta fase, de novo, ativamente**: nenhuma credencial de Neon/DigitalOcean disponível neste ambiente (`which doctl neonctl`: não encontrados; `env | grep -i neon`: vazio). A senha de produção compartilhada em chat (duas vezes: 2026-09-16 e nesta sessão) **não foi usada em nenhum momento** — nenhuma conexão, nenhum comando, nenhum log contém essa credencial. A rotação continua pendente, por decisão explícita do proprietário, para a etapa final de preparação do lançamento — registrada como pendência de segurança conhecida, nunca removida do checklist (ver `08-PENDENCIAS-OPERACIONAIS.md`).

## Melhorias aplicadas aos scripts (ver `01-CORRECOES-REALIZADAS.md` item 5 para a lista completa)

- `scripts/backup-postgres.sh`: redação de credencial em qualquer log/saída; verificação de integridade (`pg_restore --list`) imediatamente após o dump; hash SHA-256; log estruturado de execução (`backups/backup-log.jsonl`), nunca com segredo ou dado pessoal.
- `scripts/restore-postgres-test.sh`: redação de credencial; verificação de integridade do arquivo antes de restaurar; comparação opcional de contagem de tabelas entre origem e destino.

## Teste real executado nesta fase (ambiente 100% local, nunca produção)

1. `BACKUP_CONFIRM=yes DATABASE_URL=<local> ./scripts/backup-postgres.sh` → `backups/backup-20261013T145614Z.dump`, 189.810 bytes, hash SHA-256 `93c41df8c8827b9e2293f3e1636b43e0f46ffb5871ac6afdcb1281eb3ac47dbf`, verificado com `pg_restore --list` antes de declarar sucesso.
2. `RESTORE_CONFIRM=yes-i-am-sure DUMP_FILE=... TARGET_DATABASE_URL=<destino descartável local> SOURCE_DATABASE_URL=<origem local> ./scripts/restore-postgres-test.sh` → restauração concluída sem erro, comparação automática confirmou **53 tabelas em origem e destino**.
3. Banco de teste removido (`DROP DATABASE`) ao final.

## O que isto comprova e o que não comprova

**Comprova**: os scripts funcionam de ponta a ponta, incluindo as novas verificações de integridade/hash/comparação — qualquer pessoa com a credencial real de produção pode usar exatamente estes mesmos scripts, sem modificação, assim que a rotação ocorrer.

**Não comprova**: que o backup/restore funciona contra a infraestrutura REAL da Neon (mesma ressalva já registrada em `docs/tecnico/banco/fase-120-backup-neon/`) — isso depende de credencial que esta sessão não tem e não deve usar, mesmo tendo sido oferecida diretamente.

## Procedimento de recuperação — sem alteração de conteúdo, só reafirmado

Ver `docs/tecnico/banco/fase-120-backup-neon/07-RUNBOOK-BACKUP-RESTORE.md` — nenhuma mudança de procedimento nesta fase, só as melhorias de script acima, que o runbook já antecipava precisar ("verificação de integridade", "registro de execução").
