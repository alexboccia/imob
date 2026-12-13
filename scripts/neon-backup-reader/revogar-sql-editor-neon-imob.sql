-- Fase 127-A2 — revogação + DROP ROLE para o SQL Editor do console Neon
-- (projeto "imob", branch "production", banco "neondb", role de
-- migrations "neondb_owner"). SQL puro, sem meta-comandos do psql
-- (\set/\gset/\if/\echo não existem no SQL Editor web) — usar este
-- arquivo em vez de scripts/neon-backup-reader/revogar.sql quando
-- colando diretamente no editor do Neon.
--
-- Idempotente: reexecutar contra uma role já removida não falha.
-- NÃO usa CASCADE nem DROP OWNED — só revoga exatamente os privilégios
-- concedidos (ver grants-sql-editor-neon-imob.sql) e então DROP ROLE.
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'backup_reader') THEN
    RAISE NOTICE 'Role backup_reader já não existe — nada a revogar (reexecução segura).';
    RETURN;
  END IF;

  ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public REVOKE SELECT ON TABLES FROM backup_reader;
  ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public REVOKE SELECT ON SEQUENCES FROM backup_reader;

  REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM backup_reader;
  REVOKE ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public FROM backup_reader;
  REVOKE USAGE ON SCHEMA public FROM backup_reader;
  REVOKE CONNECT ON DATABASE neondb FROM backup_reader;

  -- DROP ROLE remove a role e TODAS as suas memberships (inclusive em
  -- neon_superuser) automaticamente — não exige admin_option nesses
  -- grupos, só CREATEROLE em quem executa (neondb_owner tem).
  DROP ROLE backup_reader;
  RAISE NOTICE 'Role backup_reader revogada e removida com sucesso.';
END
$$;

-- Confirmação final — deve retornar 0 linhas.
SELECT rolname FROM pg_roles WHERE rolname = 'backup_reader';
