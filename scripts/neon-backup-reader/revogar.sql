-- Fase 127-A2 — revogação completa e DROP da role de backup só-leitura.
-- Idempotente: reexecutar contra uma role já removida não falha.
--
-- Uso:
--   psql "<connection string ADMINISTRATIVA>" \
--     -v role_migracoes="<mesmo nome usado em provisionar.sql>" \
--     -f scripts/neon-backup-reader/revogar.sql
--
-- Propositalmente NÃO usa DROP OWNED BY nem CASCADE em lugar nenhum —
-- backup_reader nunca é dona de nenhum objeto (só tem privilégios
-- concedidos por outros), então REVOKE explícito de cada privilégio,
-- seguido de DROP ROLE simples, é suficiente e não arrisca remover
-- nada que pertença à aplicação.
--
-- Importante (confirmado testando nesta fase): DROP ROLE falha com
-- "role ... cannot be dropped because some objects depend on it" se
-- qualquer GRANT ainda não tiver sido revogado antes — por isso a
-- ordem abaixo (revogar tudo primeiro, DROP ROLE por último) é
-- obrigatória, não cosmética.
\set ON_ERROR_STOP on

SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'backup_reader') AS existe \gset

\if :existe

ALTER DEFAULT PRIVILEGES FOR ROLE :"role_migracoes" IN SCHEMA public REVOKE SELECT ON TABLES FROM backup_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE :"role_migracoes" IN SCHEMA public REVOKE SELECT ON SEQUENCES FROM backup_reader;

REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM backup_reader;
REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM backup_reader;
REVOKE USAGE ON SCHEMA public FROM backup_reader;

SELECT current_database() AS db_atual \gset
REVOKE CONNECT ON DATABASE :"db_atual" FROM backup_reader;

DROP ROLE backup_reader;
\echo 'Role backup_reader revogada e removida com sucesso.'

\else
\echo 'Role backup_reader já não existe — nada a revogar (reexecução segura).'
\endif

-- Confirmação final — deve retornar 0 linhas.
SELECT rolname FROM pg_roles WHERE rolname = 'backup_reader';
