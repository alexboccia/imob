-- Fase 127-A2 — verificação somente leitura dos privilégios da role de
-- backup. Nenhum comando aqui escreve, concede ou revoga nada.
--
-- Uso:
--   psql "<connection string ADMINISTRATIVA ou da própria backup_reader>" \
--     -f scripts/neon-backup-reader/verificar.sql

\echo '--- Role existe? ---'
SELECT rolname, rolcanlogin, rolsuper, rolcreatedb, rolcreaterole
FROM pg_roles WHERE rolname = 'backup_reader';

\echo '--- Privilégios de nível banco/schema ---'
SELECT
  has_database_privilege('backup_reader', current_database(), 'CONNECT') AS pode_conectar,
  has_schema_privilege('backup_reader', 'public', 'USAGE') AS pode_usar_schema_public;

\echo '--- Pode LER todas as tabelas de public? (esperado: true em todas) ---'
SELECT schemaname, tablename,
  has_table_privilege('backup_reader', schemaname || '.' || tablename, 'SELECT') AS pode_ler
FROM pg_tables WHERE schemaname = 'public'
ORDER BY tablename;

\echo '--- NÃO pode ESCREVER em nenhuma tabela? (esperado: false em todas) ---'
SELECT schemaname, tablename,
  has_table_privilege('backup_reader', schemaname || '.' || tablename, 'INSERT') AS pode_inserir_NAO_deveria,
  has_table_privilege('backup_reader', schemaname || '.' || tablename, 'UPDATE') AS pode_atualizar_NAO_deveria,
  has_table_privilege('backup_reader', schemaname || '.' || tablename, 'DELETE') AS pode_deletar_NAO_deveria
FROM pg_tables WHERE schemaname = 'public'
ORDER BY tablename;

\echo '--- Pode LER todas as sequências de public? (esperado: true em todas) ---'
SELECT sequence_schema, sequence_name,
  has_sequence_privilege('backup_reader', sequence_schema || '.' || sequence_name, 'SELECT') AS pode_ler
FROM information_schema.sequences WHERE sequence_schema = 'public';

\echo '--- Resumo: qualquer "false" na seção de leitura ou "true" na de escrita é uma anomalia a investigar antes de usar esta role para backup. ---'
