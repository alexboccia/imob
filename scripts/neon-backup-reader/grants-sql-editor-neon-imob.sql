-- Fase 127-A2 — GRANTs para a role backup_reader, prontos para colar no
-- SQL Editor do console Neon (projeto "imob", branch "production",
-- banco "neondb"). SQL puro, sem meta-comandos do psql (\gset/\if não
-- existem no SQL Editor web) e SEM SENHA NENHUMA — a role já deve ter
-- sido criada antes, pela própria aba "Roles" do console Neon (criação
-- nativa, senha gerada e exibida só pelo Neon, nunca por este arquivo
-- nem por este chat).
--
-- Pré-requisito: role "backup_reader" já existe (criada via UI do Neon).
-- Rodar isto conectado como "neondb_owner", no banco "neondb".
--
-- Confirmado por teste local (ambiente descartável, role sem CREATEROLE
-- nem SUPERUSER, só dona do banco/schema): os comandos abaixo não
-- exigem nenhum privilégio administrativo além do que o dono normal de
-- um banco/schema já tem — não dependem de "neondb_owner" ter
-- CREATEROLE ou qualquer privilégio de nível superusuário.
GRANT CONNECT ON DATABASE neondb TO backup_reader;
GRANT USAGE ON SCHEMA public TO backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup_reader;

-- Cobre tabelas/sequências criadas por migrations FUTURAS (aplicadas
-- pelo Job `imob2` usando a mesma `DATABASE_URL`/role `neondb_owner`).
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO backup_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON SEQUENCES TO backup_reader;

-- Confirmação — deve retornar exatamente "t | t":
SELECT
  has_database_privilege('backup_reader', 'neondb', 'CONNECT') AS pode_conectar,
  has_schema_privilege('backup_reader', 'public', 'USAGE') AS pode_usar_schema_public;
