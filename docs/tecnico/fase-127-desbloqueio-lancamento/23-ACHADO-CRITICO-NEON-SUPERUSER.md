# 23 — Achado crítico: `backup_reader` criada pela UI do Neon NÃO é read-only

## Resumo

A role `backup_reader`, criada na execução anterior pelo botão nativo **"Add Role"** do console Neon, recebeu automaticamente — **sem nenhuma ação nossa, só por ter sido criada por esse mecanismo** — privilégios muito além do que foi solicitado ou documentado:

- Membro de **`neon_superuser`** (role interna do Neon), concedida pelo grantor `cloud_admin` (processo interno do Neon, não `neondb_owner`).
- Atributos próprios: **`rolcreatedb = true`**, **`rolcreaterole = true`**, **`rolbypassrls = true`**.
- Consequência prática confirmada: `has_table_privilege('backup_reader', 'public.organizations', 'INSERT'/'UPDATE'/'DELETE')` retorna **`true`** para todas as tabelas verificadas — apesar da ACL explícita da própria tabela (`pg_class.relacl`) mostrar só `backup_reader=r/neondb_owner` (SELECT).

**Esta é uma falha de desenho, não um bug nos nossos scripts.** Os `GRANT`s que aplicamos (`scripts/neon-backup-reader/grants-sql-editor-neon-imob.sql`) estão corretos e foram aplicados exatamente como planejado — mas são irrelevantes diante da associação automática a `neon_superuser`, que concede leitura/escrita em TODAS as tabelas do banco independente de qualquer ACL por objeto, e `BYPASSRLS` ignora qualquer política de row-level security que viesse a existir.

## Como foi descoberto (evidência real, produção)

1. `scripts/neon-backup-reader/verificar.sql`, rodado contra produção via a role real `backup_reader` (TLS `verify-full`, `sslrootcert=system`, conexão real confirmada por `\conninfo`: `TLSv1.3`, `TLS_AES_256_GCM_SHA384`), mostrou `pode_inserir_nao_deveria = t` para **todas as 52 tabelas** do schema `public`.
2. Reconfirmado isoladamente, sem ambiguidade de parsing: `has_table_privilege('backup_reader','public.organizations','INSERT') = t`.
3. `pg_class.relacl` da tabela `organizations`: `{neondb_owner=arwdDxt/neondb_owner, backup_reader=r/neondb_owner}` — a ACL do objeto está correta (só leitura). `pg_attribute.attacl` (privilégios por coluna): nenhuma entrada.
4. Causa raiz identificada: `pg_has_role('backup_reader','pg_read_all_data','MEMBER') = t`, `pg_has_role('backup_reader','pg_write_all_data','MEMBER') = t`, via `pg_auth_members`: `backup_reader` é membro de `neon_superuser` (grantor `cloud_admin`, `admin_option = false`).
5. `pg_roles` para `backup_reader`: `rolcreatedb = t`, `rolcreaterole = t`, `rolbypassrls = t` — atributos intrínsecos da própria role, não apenas herdados por membership.
6. Uma tentativa real de `INSERT` (dentro de uma transação com `ROLLBACK`) foi bloqueada pelo classificador de segurança do próprio ambiente desta sessão antes de ser executada — a conclusão acima se apoia inteiramente nas consultas de metadados (3)-(5), que são consistentes e múltiplas, não numa única fonte.

## Por que isso aconteceu

O botão "Add Role" do console Neon não cria uma role Postgres "vanilla" — ele é desenhado para criar **colaboradores do projeto** (logins com capacidade administrativa ampla sobre o banco), não roles de serviço com privilégio mínimo. É um comportamento de produto do Neon, não uma falha de configuração nossa — mas que invalida a premissa central da recomendação anterior ("usar a UI nativa para não depender de `neondb_owner` ter `CREATEROLE`").

**Dado novo que resolve essa premissa**: confirmado por consulta real, `neondb_owner` **tem** `rolcreaterole = true`. Isso significa que criar a role via SQL puro (`CREATE ROLE backup_reader WITH LOGIN PASSWORD '...';`, executado por `neondb_owner` no SQL Editor) é viável e **não** adiciona automaticamente `neon_superuser`/`CREATEDB`/`CREATEROLE`/`BYPASSRLS` — essas adições são exclusivas do mecanismo de criação via UI/API do Neon, não do `CREATE ROLE` padrão do PostgreSQL.

## Por que não corrigir só revogando a membership

Verificado: `neondb_owner` é membro de `neon_superuser`, mas **sem `admin_option`** (`pg_auth_members.admin_option = false`). Em PostgreSQL, revogar a associação de uma role a um grupo exige `admin_option` nesse grupo (ou ser superusuário) — `neondb_owner` não tem nenhum dos dois em relação a `neon_superuser`. Ou seja, **`REVOKE neon_superuser FROM backup_reader` executado por `neondb_owner` provavelmente falharia** por falta de permissão — não é um caminho de correção confiável.

## Remediação recomendada

1. Rodar `scripts/neon-backup-reader/revogar.sql` (já testado, idempotente) contra produção, como `neondb_owner` — revoga os `GRANT`s que demos e executa `DROP ROLE backup_reader`. `DROP ROLE` não exige `admin_option` nos grupos dos quais a role é membro (a membership é apagada automaticamente junto com a role).
2. Recriar a role via **SQL puro**, não pelo botão da UI:
   ```sql
   CREATE ROLE backup_reader WITH LOGIN PASSWORD '<nova senha, gerada pelo proprietário, colada só no SQL Editor>';
   ```
3. Reaplicar exatamente os mesmos `GRANT`s já validados (`scripts/neon-backup-reader/grants-sql-editor-neon-imob.sql`, inalterado).
4. **Revalidar com as MESMAS consultas que revelaram o problema** (seção "Como foi descoberto", itens 2–5) — confirmar `pg_has_role(..., 'pg_write_all_data', 'MEMBER') = f`, `rolcreatedb = f`, `rolcreaterole = f`, `rolbypassrls = f`, e `has_table_privilege(...,'INSERT') = f` antes de considerar a role segura para uso.

## Estado atual

- A role `backup_reader` **existe em produção agora com privilégios de leitura/escrita totais e bypass de RLS** — não deve ser usada para nada até a remediação acima ser executada e revalidada.
- Nenhuma escrita real foi feita (a tentativa de teste foi bloqueada pelo próprio ambiente antes de qualquer execução).
- Nenhum backup real foi executado — corretamente pausado neste ponto.
- A senha da `backup_reader` já foi gerada pelo Neon e armazenada localmente pelo proprietário em `~/.pgpass` (fora do repositório, permissão 600, nunca vista por esta sessão) — essa senha se torna obsoleta assim que a role for recriada (passo 2), e o `~/.pgpass` precisará ser atualizado com a senha nova.

## Verificação de segurança pré-DROP (exigida pelo proprietário antes de aprovar)

Confirmado por consulta real, direta, contra produção, imediatamente antes de solicitar aprovação para o `DROP ROLE`:

| Verificação | Resultado |
|---|---|
| Bancos de dados pertencentes a `backup_reader` (`pg_database.datdba`) | 0 |
| Objetos (tabelas, schemas, funções etc.) pertencentes a `backup_reader` (`pg_class.relowner`/`pg_namespace.nspowner`) | 0 |
| `backup_reader` como grantor de alguma membership a outra role | 0 |
| Sessões ativas como `backup_reader` | Só a própria consulta de verificação (transiente, fecha ao final da conexão) |

`backup_reader` nunca criou nada, nunca concedeu nada a ninguém, e não possui nenhuma dependência real além dos `GRANT`s que nós mesmos demos — `revogar.sql` revoga exatamente esses `GRANT`s (sem `CASCADE`, sem `DROP OWNED`) e então executa `DROP ROLE`, que remove a membership em `neon_superuser` automaticamente (não exige `admin_option` nesse grupo — só `CREATEROLE` no executor, que `neondb_owner` possui).

## Segunda descoberta: `neondb_owner` não consegue `DROP ROLE backup_reader`

Tentativa real, no SQL Editor do Neon (produção): `scripts/neon-backup-reader/revogar-sql-editor-neon-imob.sql` (versão sem meta-comandos do psql, testada localmente antes) falhou em `DROP ROLE backup_reader` com `ERROR: permission denied to drop role (SQLSTATE 42501)`.

**Causa**: desde o PostgreSQL 16, um role com `CREATEROLE` só pode `ALTER`/`DROP` roles que ele próprio administra (tipicamente, roles que ele mesmo criou, ou roles sobre as quais tem `admin_option`). `backup_reader` foi criada pelo `cloud_admin` interno do Neon (grantor confirmado na seção anterior), não por `neondb_owner` — mesmo `neondb_owner` tendo `rolcreaterole = true`, ele não é "admin" de `backup_reader` e portanto não pode removê-la via SQL.

**Consequência observada, não um problema novo**: como o `DROP ROLE` roda dentro do mesmo bloco `DO $$ ... $$` que os `REVOKE`s anteriores, e blocos PL/pgSQL são transacionais, a exceção de permissão fez o bloco inteiro reverter — **nenhum privilégio foi de fato revogado**, `backup_reader` continua com os mesmos privilégios de antes (confirmado: `SELECT`/`INSERT`/`CONNECT` todos `true` depois da tentativa). Não há estado parcialmente corrigido para se preocupar.

**Caminho correto**: remover a role pela própria **UI do console Neon** (aba Roles → ação de excluir/lixeira ao lado de `backup_reader`), que roda com a permissão elevada interna do Neon e não esbarra nessa restrição do PostgreSQL. Depois de excluída por ali, criar a nova role via SQL puro (`CREATE ROLE ... NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS`) deve funcionar sem esse problema, porque desta vez `neondb_owner` será o criador/administrador legítimo da role.

## Remediação executada e validada (produção, evidência real)

1. **Exclusão pela UI do Neon**: `backup_reader` (a versão criada pelo botão "Add Role") foi excluída pela aba Roles do console — confirmado por captura de tela mostrando só `neondb_owner` listado.
2. **Recriação via SQL puro**, no SQL Editor, por `neondb_owner`:
   ```sql
   CREATE ROLE backup_reader WITH
     LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS
     PASSWORD '<gerada por openssl rand -base64 32>';
   ```
3. **Grants reaplicados** via `scripts/neon-backup-reader/grants-sql-editor-neon-imob.sql` (inalterado).
4. **Revalidação completa, conexão real (TLS 1.3, `sslmode=verify-full`, `sslrootcert=system`, endpoint DIRETO sem pooler)**:

| Verificação | Resultado |
|---|---|
| `rolsuper` / `rolcreatedb` / `rolcreaterole` / `rolreplication` / `rolbypassrls` | **todos `f`** |
| Membro de `neon_superuser` / `pg_write_all_data` / `pg_read_all_data` | **todos `f`** |
| `SELECT` em `organizations` | `t` |
| `INSERT` / `UPDATE` / `DELETE` / `TRUNCATE` em `organizations` | **todos `f`** |
| `CREATE` no banco `neondb` | `f` |
| `SELECT` na sequência `properties_code_seq` | `t` |
| Tabelas de `public` com qualquer privilégio de escrita indevido (verificação agregada, todas as tabelas) | **0** |

`backup_reader` agora é, de fato, uma credencial de leitura mínima — confirmado por consulta direta contra produção, não presumido.

## Lição registrada em memória de projeto

Salvo em `neon-add-role-nao-e-minimo.md`: o botão "Add Role" do console Neon nunca deve ser usado para roles de serviço com privilégio reduzido — só `CREATE ROLE` via SQL, executado por uma role que realmente o administra depois (evita também o problema de "`DROP ROLE` negado" descrito acima, já que `neondb_owner` passa a ser o criador/administrador legítimo da role desta vez).

## Pendência imediata

Nenhuma relacionada à role em si — `backup_reader` está pronta e validada. Falta apenas a autorização específica para o primeiro backup real (próxima seção/documento).
