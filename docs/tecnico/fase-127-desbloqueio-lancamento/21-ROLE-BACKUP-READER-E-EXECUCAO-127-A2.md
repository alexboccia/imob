# 21 — Role `backup_reader`: validação de privilégios e execução controlada do backup Neon

Valida em detalhe a recomendação da seção 5 de `20-PREPARACAO-BACKUP-127-A2.md` — encontrou e corrigiu uma lacuna real nos privilégios propostos. Nenhuma role foi criada no Neon, nenhum backup real foi executado, nenhuma credencial de produção foi usada.

## 1. Diagnóstico dos privilégios — **correção real encontrada**

**A SQL recomendada na execução anterior estava incompleta.** `GRANT SELECT ON ALL TABLES IN SCHEMA public` **não cobre sequências** — no PostgreSQL, sequências são um tipo de objeto separado de tabelas para fins de GRANT, apesar de aparecerem juntas em vários catálogos.

**Confirmado por reprodução**: criada uma sequência real (`codigo_seq`, espelhando `Property.code` do schema deste projeto — `prisma/schema.prisma:453`, único campo `@default(autoincrement())` de todo o projeto), uma role com `SELECT` só em tabelas, e `pg_dump` como essa role **falhou**:
```
pg_dump: error: query failed: ERROR:  permission denied for sequence codigo_seq
pg_dump: detail: Query was: SELECT last_value, is_called FROM public.codigo_seq
```
Isto é uma falha **alta e clara** (pg_dump recusa continuar, exit != 0) — não um dump incompleto silencioso. Ainda assim, teria feito o primeiro backup real falhar na primeira tentativa, exatamente o tipo de problema que esta preparação existe para evitar.

**Correção**: adicionar `GRANT SELECT ON ALL SEQUENCES IN SCHEMA public` — com isso, `pg_dump` teve sucesso e capturou corretamente `SELECT pg_catalog.setval('public.codigo_seq', 500, true);`, confirmado restaurado com o valor correto num banco de destino novo.

## 2. Objetos adicionais verificados (schema real deste projeto)

| Objeto | Presente no schema real? | Precisa de privilégio adicional? |
|---|---|---|
| Sequências | **Sim, 1** (`Property.code`) | Sim — `SELECT ON ALL SEQUENCES`, corrigido acima |
| Views | Não (0, confirmado via `information_schema.views`) | — |
| Funções/procedures customizadas no schema `public` | Não (0, confirmado via `pg_proc`) | — |
| Outros schemas além de `public` | Não (confirmado via `information_schema.tables`) | — |
| Extensões PostgreSQL (`uuid-ossp`, `pgcrypto`, etc.) | Não — este projeto gera `cuid()`/UUID em JavaScript (Prisma `@default(cuid())`), nunca via função SQL | — |
| Foreign tables / large objects | Não usados neste projeto | — |

**Conclusão**: o schema real é simples o suficiente para que `SELECT` em tabelas + sequências do schema `public` seja **suficiente e completo** para um backup lógico fiel — não há lacuna adicional a cobrir.

## 3. Privilégios futuros — default privileges, com a role correta

Testado e confirmado: `ALTER DEFAULT PRIVILEGES` só se aplica automaticamente a objetos **criados pela mesma role que executou o `ALTER DEFAULT PRIVILEGES`** (ou explicitamente `FOR ROLE <role>`). Em produção, migrations são aplicadas pelo Job `imob2` usando a `DATABASE_URL` da aplicação — ou seja, pela role administrativa da Neon (`neondb_owner` ou equivalente), não por quem cria a `backup_reader`. **A SQL precisa do `FOR ROLE` explícito** para que tabelas/sequências criadas por migrations futuras sejam cobertas automaticamente, sem precisar de um GRANT manual depois de cada migration.

Confirmado por teste: sem `FOR ROLE` correto, uma tabela nova criada por uma role diferente da que setou o default privilege **não** é coberta automaticamente — teria sido necessário recriar o `GRANT SELECT` manualmente depois de toda migration futura, o que é operacionalmente frágil e fácil de esquecer.

## 4. SQL corrigida e completa

> **Atualização**: a SQL solta abaixo tinha um bug real de sintaxe (substituição de variável do `psql` não funciona dentro de `DO $$ $$`) — confirmado tentando executá-la. A versão corrigida, testada e idempotente está em `scripts/neon-backup-reader/provisionar.sql` (criação) e `scripts/neon-backup-reader/revogar.sql` (revogação) — ver `22-EXECUCAO-OPERACIONAL-BACKUP-127-A2.md` para o diagnóstico completo e as evidências. Use os arquivos, não a reprodução abaixo (mantida só para referência do que cada GRANT faz).

```sql
-- Referência conceitual — a forma executável está em scripts/neon-backup-reader/.
CREATE ROLE backup_reader WITH LOGIN PASSWORD '<gerada por gerenciador de secrets, nunca neste chat>';

GRANT CONNECT ON DATABASE <nome_do_banco> TO backup_reader;
GRANT USAGE ON SCHEMA public TO backup_reader;
GRANT SELECT ON ALL TABLES IN SCHEMA public TO backup_reader;
GRANT SELECT ON ALL SEQUENCES IN SCHEMA public TO backup_reader;

-- "FOR ROLE neondb_owner" (ajustar o nome real da role administrativa —
-- usar scripts/neon-backup-reader/descobrir-role-migracoes.sql para
-- confirmar, não assumir) garante que tabelas/sequências criadas por
-- migrations FUTURAS continuem legíveis sem GRANT manual repetido.
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON TABLES TO backup_reader;
ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner IN SCHEMA public GRANT SELECT ON SEQUENCES TO backup_reader;
```

**Justificativa de cada permissão**:
- `CONNECT`: sem isso, a role nem abre uma conexão ao banco.
- `USAGE ON SCHEMA public`: sem isso, a role não pode "ver" nenhum objeto dentro do schema, mesmo com `SELECT` concedido nos objetos individualmente.
- `SELECT ON ALL TABLES`: ler dados e estrutura das tabelas existentes hoje.
- `SELECT ON ALL SEQUENCES`: ler o valor atual das sequências existentes hoje — **sem isso, `pg_dump` falha** (seção 1).
- `ALTER DEFAULT PRIVILEGES ... FOR ROLE <role de migrations>`: estender as duas garantias acima a objetos futuros, sem depender de lembrar de regrantar depois de cada deploy com migration nova.

**Privilégios explicitamente NÃO concedidos** (conforme exigido): `SUPERUSER`, `CREATEDB`, `CREATEROLE`, `INSERT`/`UPDATE`/`DELETE`/`TRUNCATE`, `DROP`, qualquer privilégio de escrita ou administração.

## 5. Como testar o acesso (procedimento para quando a role real existir)

```bash
psql "postgresql://backup_reader:<senha>@<host-neon>/<banco>?sslmode=require" -c "SELECT 1;"
```
Conectividade básica — mesmo princípio do `checarBancoDeDados()` já usado em `/api/admin/diagnostics` (`src/lib/health.ts`), mas com a credencial de backup, nunca com `DATABASE_URL` da aplicação.

## 6. Como verificar que a role não consegue escrever (demonstrado nesta fase, ambiente descartável)

| Tentativa | Resultado |
|---|---|
| `INSERT` | `ERROR: permission denied for table itens` |
| `UPDATE` | `ERROR: permission denied for table itens` |
| `DELETE` | `ERROR: permission denied for table itens` |
| `DROP TABLE` | `ERROR: must be owner of table itens` |
| `SELECT nextval(...)` (avançar sequência, não só ler) | `ERROR: permission denied for sequence codigo_seq` |

`SELECT` numa sequência garante **leitura** do valor atual (`last_value`) — nunca a capacidade de avançá-la (`nextval`) ou alterá-la (`setval`/`ALTER SEQUENCE`). Confirmado na prática, não só por leitura da documentação do PostgreSQL.

## 7. Como revogar o acesso posteriormente

Usar `scripts/neon-backup-reader/revogar.sql` (testado, idempotente, ordem correta — ver `22-EXECUCAO-OPERACIONAL-BACKUP-127-A2.md` para a evidência de que `DROP ROLE` falha se a ordem for invertida).

**Sem impacto operacional** — reconfirmado: `backup_reader` nunca é referenciada por `DATABASE_URL`, não aciona o Job `imob2`, não dispara deploy. Pode ser revogada/recriada livremente, inclusive entre um backup e outro. **Também confirmado**: sessões ativas da role não impedem a revogação/remoção.

## 8. Evidências de testes isolados (resumo; nenhum dado real, nenhum acesso a produção)

| # | Teste | Resultado |
|---|---|---|
| 1 | `pg_dump` com `SELECT` só em tabelas (sem sequências) | Falha clara: `permission denied for sequence` |
| 2 | `pg_dump` com `SELECT` em tabelas + sequências | Sucesso, `setval` correto no dump |
| 3 | `ALTER DEFAULT PRIVILEGES` sem `FOR ROLE` correto | Objeto novo criado por outra role não herda o privilégio |
| 4 | Tentativas de escrita (seção 6) | Todas recusadas, mensagens de erro claras |
| 5 | Restauração do backup gerado pela role mínima, em banco novo e vazio | Sucesso — sequência restaurada com valor correto (500) |

Todas as roles/bancos descartáveis usados nestes testes foram removidos ao final (`DROP ROLE`/`DROP DATABASE`); nenhum arquivo de backup de teste permaneceu em `backups/`.

## 9. Arquivos alterados

Nenhum — esta execução foi validação de privilégios SQL e investigação, não uma correção de `scripts/backup-postgres.sh`/`restore-postgres-test.sh` (que já incorporaram as correções da execução anterior: `--no-owner --no-privileges --single-transaction`, destino não vazio, limpeza de parciais, rastreabilidade). Os dois scripts já lidam corretamente com qualquer credencial via `DATABASE_URL`/`TARGET_DATABASE_URL`, incluindo a futura `backup_reader` — nenhuma mudança de código foi necessária para suportar a role com privilégio mínimo.

## 10. Impacto de performance do backup lógico (investigado, não presumido)

`pg_dump` abre uma única transação consistente (snapshot) para a duração inteira do dump — isso significa: (a) nenhuma escrita é bloqueada (MVCC do PostgreSQL permite leitores e escritores simultâneos sem lock mútuo); (b) a transação de longa duração do dump pode **retardar o `VACUUM`** de limpar linhas mortas mais antigas que o início do snapshot, durante a execução do dump — efeito temporário, desfeito quando o dump termina e a transação encerra. Para o volume atual (pré-comercial, dump de desenvolvimento ~5MB em ~1 segundo), este efeito é desprezível. **Não medido** contra o volume real de produção — se o banco real crescer significativamente, o tempo de dump (e portanto a duração desse efeito) cresce proporcionalmente; não há dado real para quantificar isso agora, e não presumo "impacto zero" sem essa medição.

## 11. Segurança de credenciais (reconfirmado, sem lacuna nova)

- `DATABASE_URL`/senha nunca passam por argumento de linha de comando visível (`ps aux`) — sempre variável de ambiente, lida pelo próprio `pg_dump`/`psql` do ambiente do processo, nunca interpolada num argumento.
- Connection string sempre redigida em qualquer log/console (mecanismo pré-existente, reconfirmado).
- Nenhum segredo é passado ao Git, hardcoded, ou persistido em texto puro em nenhum artefato desta fase.
- TLS: Neon exige/recomenda `sslmode=require` nas connection strings — este projeto não fixa esse parâmetro localmente (Postgres local de desenvolvimento não usa TLS), mas a connection string real de produção, fornecida pela própria Neon, já inclui isso por padrão. **Não verificado nesta sessão** (sem acesso à connection string real) — registrado como presunção razoável baseada no comportamento padrão documentado da Neon, não como fato confirmado.
- Revogação/rotação da credencial de backup após o uso: coberta na seção 7 — revogável a qualquer momento, sem dependência operacional.

## 12. Garantias operacionais (seção 8 do briefing) — reconfirmadas

A `backup_reader`, por desenho de privilégio mínimo, **não pode**: executar migrations (sem privilégio de escrita/DDL), modificar schema, alterar registros, excluir dados. Ela nunca é referenciada por `DATABASE_URL` nem pelo Job `imob2` — não aciona deploy, não reinicia o serviço web, não toca a senha da aplicação.

## 13. Dependências reais (inalteradas desde a execução anterior)

1. Acesso ao painel/SQL Editor da Neon, com privilégio administrativo, para executar a SQL da seção 4 — esta sessão não possui.
2. Confirmação do nome real da role administrativa da Neon (usado como `<role_de_migrations>`/`neondb_owner` nos exemplos — nome genérico até confirmado no painel).

## 14. Critérios de sucesso desta preparação

- [x] Estratégia de privilégio mínimo definida e **corrigida** (sequências).
- [x] Acesso de leitura validado localmente (tabela + sequência).
- [x] Impossibilidade de escrita demonstrada (5 tentativas, todas recusadas).
- [x] Backup completo simulado com a role de privilégio mínimo real.
- [x] Restauração isolada validada com esse backup (sequência correta no destino).
- [x] Criptografia e integridade — reconfirmadas, mecanismo inalterado desde a execução anterior.
- [x] Procedimento real documentado (seção 4, com `FOR ROLE` corrigido).
- [x] Ações de produção claramente identificadas (seção 13).

---

## SOLICITAÇÃO FORMAL DE AUTORIZAÇÃO — CRIAR `backup_reader` E EXECUTAR O BACKUP REAL

**O que será criado**: uma role PostgreSQL de só-leitura no banco de produção da Neon, com exatamente os privilégios da seção 4 (corrigidos — tabelas + sequências, presente e futuro).

**Quem deve executar**: você, ou quem designar com acesso administrativo ao painel/SQL Editor da Neon — esta sessão não tem esse acesso.

**Risco de criar a role**: nenhum impacto na aplicação (não toca `DATABASE_URL`, não aciona deploy/Job `imob2`) — confirmado estruturalmente, não apenas presumido.

**Depois de criada**, o backup real segue o procedimento já documentado em `20-PREPARACAO-BACKUP-127-A2.md`, seção 12, usando a connection string da nova role em vez de `DATABASE_URL` da aplicação.

**Esta execução não criou a role, não executou backup real, não acessou dados de produção.**

---

## VEREDITO: 127-A2 — ROLE DE BACKUP VALIDADA E PROCEDIMENTO OPERACIONAL PREPARADO; CRIAÇÃO NO NEON E BACKUP REAL AGUARDANDO AUTORIZAÇÃO.

Um gap real nos privilégios propostos (sequências) foi encontrado, reproduzido e corrigido antes de qualquer execução real — a SQL anterior teria falhado na primeira tentativa de backup de produção.
