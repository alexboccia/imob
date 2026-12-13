-- Fase 127-A2, Etapa A ("Confirmação do ambiente") — descoberta segura
-- e somente-leitura do nome real da role administrativa/de migrations.
-- Lê só METADADOS de catálogo (quem é dono de cada tabela), nunca
-- nenhuma linha de dado de negócio (imóveis, pessoas, clientes etc.).
-- Seguro para rodar com a DATABASE_URL atual da aplicação (a mesma já
-- usada em runtime) — não é uma operação nova nem de maior risco do
-- que o que a aplicação já faz a cada request.
--
-- Uso:
--   psql "<DATABASE_URL atual>" -f scripts/neon-backup-reader/descobrir-role-migracoes.sql

\echo '--- Role da conexão atual (geralmente a mesma usada por DATABASE_URL/migrations) ---'
SELECT current_user AS role_da_conexao_atual;

\echo '--- Donos distintos das tabelas em public (esperado: uma única role) ---'
SELECT DISTINCT tableowner FROM pg_tables WHERE schemaname = 'public';

\echo '--- Se as duas consultas acima concordarem num único nome, esse é o valor a usar como "role_migracoes" em provisionar.sql/revogar.sql. ---'
