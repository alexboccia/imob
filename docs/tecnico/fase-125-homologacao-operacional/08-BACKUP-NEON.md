# 08 — Backup do Neon

## Scripts auditados

`scripts/backup-postgres.sh` — confirmado nesta fase, linha a linha: exige `BACKUP_CONFIRM=yes` explícito; exige `DATABASE_URL`; redige usuário/senha antes de qualquer log (`sed -E 's#^(postgres(ql)?://)[^@]*@#\1***:***@#'`); `pg_dump -F c`; verificação de integridade via `pg_restore --list` (nunca restaura, só lê o índice); hash SHA-256; log JSONL (`backups/backup-log.jsonl`, nunca com credencial).

## Execução real nesta fase (ambiente isolado)

O ambiente de desenvolvimento desta sessão não tinha `pg_dump`/`pg_restore` instalados diretamente no host — só dentro do container Docker do Postgres. Criado um shim temporário (`pg_dump`/`pg_restore`/`psql` redirecionando para `docker exec`) para exercitar o script exatamente como ele é, sem modificar uma linha dele.

**Resultado real**: `BACKUP_CONFIRM=yes DATABASE_URL=<banco de teste local>` → `backups/backup-20261014T023853Z.dump`, **5.181.373 bytes**, hash SHA-256 `001429f7...` calculado e exibido, `pg_restore --list` confirmou o arquivo válido antes de reportar sucesso. Ferramenta: `pg_dump (PostgreSQL) 16.14`.

## Segurança

- [x] Nenhum valor de credencial impresso em nenhum momento (confirmado lendo a saída real do script).
- [x] Confirmação explícita obrigatória (`BACKUP_CONFIRM=yes`) — testado recusar sem ela (comportamento documentado, consistente com testes da Fase 120).
- [x] Arquivo de saída em `backups/`, confirmado no `.gitignore`.

## Integridade

Hash SHA-256 calculado e registrado no log JSONL. `pg_restore --list` (verificação não-destrutiva) confirmou o arquivo como um dump válido antes do script reportar sucesso.

## Tratamento de falhas

Confirmado no código: se `pg_dump` falhar, o script grava `"resultado":"FALHA"` no log e sai com código 1, sem deixar um arquivo parcial reportado como sucesso. Se `pg_restore --list` falhar (arquivo corrompido), grava `"resultado":"ARQUIVO_INVALIDO"` e sai 1.

## Compatibilidade

Confirmado: o dump gerado contra o banco de teste local (schema com as 77 migrations, incluindo as 2 pendentes) foi restaurado com sucesso (ver `09-RESTAURACAO.md`), provando compatibilidade de ponta a ponta.

## Procedimento para executar um backup real futuro (não executado agora)

1. Credencial Neon rotacionada (`10-CREDENCIAIS.md`) — pré-requisito, nunca pular.
2. Obter a connection string **sem pooling** da Neon (recomendação oficial para `pg_dump`) por mecanismo seguro — nunca colada em chat.
3. Exportar `DATABASE_URL` no ambiente da sessão (nunca em arquivo do repositório).
4. `BACKUP_CONFIRM=yes bash scripts/backup-postgres.sh`.
5. Validar o hash e o tamanho reportados antes de considerar o backup confiável.
6. Guardar o arquivo fora do repositório (ex: armazenamento seguro separado) — `backups/` é local e ignorado pelo git de propósito.

## Nenhum backup real foi executado

Confirmado — toda a validação desta fase foi contra o banco de teste local, nunca a credencial exposta, nunca produção.
