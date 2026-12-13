-- Fase 127-A2 — provisionamento idempotente da role de backup só-leitura.
-- NUNCA editar este arquivo para colocar a senha ou o nome da role de
-- migrations literalmente — ambos vêm de variáveis psql (-v), nunca
-- versionadas.
--
-- Uso:
--   psql "<connection string ADMINISTRATIVA>" \
--     -v senha="<senha gerada por gerenciador de secrets, SEM aspas — psql adiciona a aspa>" \
--     -v role_migracoes="<nome real da role que roda as migrations>" \
--     -f scripts/neon-backup-reader/provisionar.sql
--
-- Nota técnica (confirmada testando nesta fase): a substituição de
-- variáveis do psql (":'var'"/":\"var\"") NÃO ocorre dentro de blocos
-- com dollar-quoting ($$ ... $$) — por isso este script evita blocos
-- DO/PL-pgSQL para qualquer trecho que precise de ":'senha'" ou
-- ":\"role_migracoes\"", usando "\gset"/"\if" do psql em vez disso.
--
-- Reexecução segura: rodar este arquivo mais de uma vez não falha e não
-- troca a senha de uma role já existente — os GRANTs são idempotentes
-- por natureza do PostgreSQL (regrantar não é erro).
\set ON_ERROR_STOP on

SELECT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'backup_reader') AS ja_existe \gset

\if :ja_existe
\echo 'Role backup_reader já existe — senha NÃO foi alterada (reexecução segura). Para trocar a senha, use ALTER ROLE backup_reader WITH PASSWORD explicitamente, fora deste script.'
\else
CREATE ROLE backup_reader WITH LOGIN PASSWORD :'senha';
\echo 'Role backup_reader criada.'
\endif

SELECT current_database() AS db_atual \gset
GRANT CONNECT ON DATABASE :"db_atual" TO backup_reader;
GRANT USAGE ON SCHEMA public TO backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup_reader;

-- "FOR ROLE" garante que tabelas/sequências criadas por migrations
-- FUTURAS (aplicadas pela role de migrations, nunca por quem roda este
-- script) continuem legíveis sem regrant manual depois de cada deploy.
-- Ver docs/tecnico/fase-127-desbloqueio-lancamento/21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md,
-- seção 3, para a evidência de por que isto é necessário. Se o nome em
-- "role_migracoes" estiver errado, o comando abaixo falha com uma
-- mensagem clara do próprio PostgreSQL (role inexistente) — o script
-- para aqui (ON_ERROR_STOP), nunca prossegue com um estado parcial
-- silencioso.
ALTER DEFAULT PRIVILEGES FOR ROLE :"role_migracoes" IN SCHEMA public GRANT SELECT ON TABLES TO backup_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE :"role_migracoes" IN SCHEMA public GRANT SELECT ON SEQUENCES TO backup_reader;

-- Confirmação final, sempre impressa — nunca assume sucesso silencioso.
SELECT
  'backup_reader' AS role,
  has_database_privilege('backup_reader', current_database(), 'CONNECT') AS pode_conectar,
  has_schema_privilege('backup_reader', 'public', 'USAGE') AS pode_usar_schema_public;
