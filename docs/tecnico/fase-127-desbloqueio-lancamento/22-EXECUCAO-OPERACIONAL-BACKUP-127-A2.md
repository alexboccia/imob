# 22 — Execução operacional do backup 127-A2: scripts definitivos, revogação robusta e TLS

## 0. Ambiente real confirmado (identificadores, nunca segredos)

| Campo | Valor |
|---|---|
| Projeto Neon | `imob` |
| Branch | `production` (branch padrão) |
| Banco | `neondb` |
| Role administrativa / de migrations | `neondb_owner` |
| Schema | `public` |
| Roles existentes antes desta operação | Só `neondb_owner` |

**Nota de segurança**: uma connection string real (com senha) foi colada no chat durante esta identificação — confirma o usuário (`neondb_owner`), pooler, `sslmode=require`, `channel_binding=require`, mas **não foi reproduzida, armazenada, usada ou conectada**. Esta é a terceira exposição da mesma credencial em cerca de um mês (registrado em memória de projeto); a rotação (127-A1) continua tecnicamente pronta e testada, só aguardando aprovação.

Arquivo novo desta execução: `scripts/neon-backup-reader/grants-sql-editor-neon-imob.sql` — SQL puro (sem meta-comandos do psql, sem senha), com os identificadores reais já preenchidos, pronto para colar no SQL Editor do console Neon depois que a role for criada pela própria UI nativa do Neon (ver seção 0.1).

### 0.1 — Por que a criação da role deve ser feita pela UI do Neon, não por `CREATE ROLE` via SQL

Confirmado por teste local (ambiente descartável): uma role dona de banco/schema, **sem** `CREATEROLE`, falha ao tentar `CREATE ROLE` (`ERROR: permission denied to create role — DETAIL: Only roles with the CREATEROLE attribute may create roles`). Não há evidência de que `neondb_owner` tenha `CREATEROLE` no Neon — criar a role pela aba **Roles** do console (botão nativo "Create Role") contorna essa incerteza por completo, porque a criação é feita pelo control-plane do Neon, não por uma sessão SQL comum. Vantagem adicional: a senha é gerada e exibida só pela própria interface do Neon, nunca passa por `psql`, por este chat, ou por nenhum arquivo.

**Confirmado também**: depois que a role já existe, os `GRANT`s e o `ALTER DEFAULT PRIVILEGES FOR ROLE neondb_owner` (que `neondb_owner` aplica sobre si mesma) **não exigem nenhum privilégio administrativo elevado** — testado com uma role dona de banco/schema sem `CREATEROLE` nem `SUPERUSER`: todos os `GRANT`s e o `ALTER DEFAULT PRIVILEGES` funcionaram normalmente. Ou seja, mesmo que `neondb_owner` não tenha `CREATEROLE`, o restante do procedimento (seção 2 abaixo) deve funcionar sem problema.

Implementa e testa os artefatos reais que `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md` só havia descrito em SQL solta dentro de um markdown. Encontrou e corrigiu um segundo bug real (substituição de variáveis do `psql` dentro de blocos `DO $$ $$`), além de confirmar empiricamente o comportamento de `DROP ROLE` com dependências e sessões ativas. Nenhuma operação real contra produção foi executada.

## 1. Problemas resolvidos nesta execução

### 1.1 — Bug real: substituição de variáveis do `psql` não funciona dentro de `DO $$ ... $$`

A SQL da execução anterior usava `:'senha'` e `:"role_migracoes"` dentro de blocos `DO $$ BEGIN ... END $$;` para permitir criação condicional e tratamento de erro. **Isso não funciona** — confirmado reproduzindo o erro exato: `ERROR: syntax error at or near ":"`. O `psql` não interpola variáveis (`:nome`/`:'nome'`/`:"nome"`) dentro de texto delimitado por dollar-quoting, por desenho (para não confundir literais de corpo de função PL/pgSQL que contenham dois-pontos). A SQL anterior, se executada como estava, teria falhado na primeira tentativa real.

**Correção**: reescritos `provisionar.sql` e `revogar.sql` usando os meta-comandos nativos do `psql` — `\gset` (captura o resultado de uma consulta numa variável) e `\if`/`\else`/`\endif` (condicional) — para toda a lógica que precisa de substituição de variável, mantendo blocos `DO $$ $$` apenas onde não há nenhuma variável `:var` envolvida.

### 1.2 — Segundo detalhe corrigido: formato do valor passado em `-v senha=...`

A documentação anterior sugeria `-v senha="'<senha>'"` (com aspas simples já incluídas no valor). **Isso duplicaria as aspas** — `:'senha'` já adiciona a quotação SQL correta ao redor do valor cru. Confirmado por teste: passar o valor pré-quotado produzia uma senha literal contendo caracteres de aspas indesejados. Corrigido: `-v senha=<valor cru, sem aspas>` em toda a documentação e nos scripts.

## 2. Arquivos criados

| Arquivo | Propósito |
|---|---|
| `scripts/neon-backup-reader/provisionar.sql` | Criação idempotente da role + todos os grants (tabelas, sequências, default privileges futuros) |
| `scripts/neon-backup-reader/revogar.sql` | Revogação completa + `DROP ROLE`, idempotente, ordem correta (revoga tudo antes de tentar o `DROP`) |
| `scripts/neon-backup-reader/verificar.sql` | Verificação somente-leitura: confirma `SELECT` em cada tabela/sequência, confirma ausência de `INSERT`/`UPDATE`/`DELETE` |
| `scripts/neon-backup-reader/descobrir-role-migracoes.sql` | Etapa A (seção 6) — descoberta segura e só-leitura do nome real da role administrativa, sem ler nenhum dado de negócio |

## 3. SQL definitiva de criação

Ver `scripts/neon-backup-reader/provisionar.sql` (arquivo completo, comentado). Resumo do uso:
```bash
psql "<connection string ADMINISTRATIVA da Neon>" \
  -v senha="<senha gerada por gerenciador de secrets, SEM aspas>" \
  -v role_migracoes="<nome real, descoberto via descobrir-role-migracoes.sql>" \
  -f scripts/neon-backup-reader/provisionar.sql
```

## 4. SQL definitiva de revogação

Ver `scripts/neon-backup-reader/revogar.sql`. Resumo do uso:
```bash
psql "<connection string ADMINISTRATIVA da Neon>" \
  -v role_migracoes="<mesmo nome usado na criação>" \
  -f scripts/neon-backup-reader/revogar.sql
```

**Comportamento confirmado por teste direto, não presumido**: `DROP ROLE backup_reader` executado **sem** revogar antes falha com:
```
ERROR:  role "backup_reader" cannot be dropped because some objects depend on it
DETAIL:  privileges for schema public
privileges for database backup_reader_test
privileges for table t1
privileges for sequence s1
privileges for default privileges on new relations belonging to role imoveis in schema public
privileges for default privileges on new sequences belonging to role imoveis in schema public
```
Por isso `revogar.sql` revoga **tudo** antes de tentar o `DROP ROLE` — a ordem é obrigatória, não estética.

**Sessões ativas não impedem o `DROP ROLE`** — confirmado: abri uma sessão como `backup_reader` rodando `pg_sleep(8)` em background e, no meio dessa espera, executei `revogar.sql` com sucesso total (revogação + `DROP ROLE`, sem erro, sem esperar a sessão encerrar). Isto é comportamento padrão do PostgreSQL (uma role pode ser removida mesmo com conexões abertas — a conexão existente continua até ser encerrada por outro motivo, mas novas conexões com a credencial removida falham imediatamente).

## 5. Evidências de testes (banco e roles descartáveis, nunca produção)

| # | Teste | Resultado |
|---|---|---|
| 1 | `provisionar.sql`, primeira execução | Role criada, todos os grants aplicados, confirmação final `pode_conectar=t, pode_usar_schema_public=t` |
| 2 | `provisionar.sql`, segunda execução (idempotência) — senha diferente passada | Detecta role existente, **não troca a senha**, reaplica grants sem erro |
| 3 | `verificar.sql` | `SELECT` confirmado em todas as tabelas/sequências; `INSERT`/`UPDATE`/`DELETE` confirmados ausentes em todas |
| 4 | Tentativas reais de escrita como `backup_reader` (`INSERT`, `nextval`) | `permission denied`, ambas |
| 5 | Backup real (`pg_dump`) usando a connection string de `backup_reader` | Sucesso, mesmo mecanismo de `scripts/backup-postgres.sh` já validado |
| 6 | `DROP ROLE` direto, sem revogar antes | Falha com erro de dependência (seção 4) |
| 7 | `revogar.sql`, ordem correta | Sucesso — revoga tudo, depois `DROP ROLE` sem erro |
| 8 | `revogar.sql`, segunda execução (role já removida) | Idempotente — "nada a revogar", sem erro |
| 9 | Conexão como `backup_reader` depois de revogado | `FATAL: role "backup_reader" does not exist` |
| 10 | `DROP ROLE` com sessão ativa (`pg_sleep` em background) | Sucesso, sem esperar a sessão encerrar |
| 11 | `descobrir-role-migracoes.sql` | Identifica corretamente a role dona das tabelas (`tableowner`) e a role da conexão atual |

Todos os bancos/roles descartáveis foram removidos ao final; nenhum arquivo de backup de teste permaneceu em `backups/`.

## 6. Segurança das credenciais (seção 3.3 do briefing)

- **Geração da senha**: responsabilidade do gerenciador de secrets do proprietário (ex.: `openssl rand -base64 32`, já documentado em `.env.example` para outros secrets deste projeto) — nunca gerada ou sugerida por este script.
- **Uso sem expor no histórico**: a senha é passada via `-v senha=...` do `psql`, nunca interpolada num literal SQL versionado. Isto ainda aparece no histórico do shell se digitado interativamente — recomendação explícita: executar o comando a partir de um arquivo lido por um gerenciador de secrets (`source <(secrets-tool get backup-reader-password)`) ou desabilitar temporariamente o histórico do shell (`set +o history` antes, `set -o history` depois), nunca colar a senha diretamente numa sessão com histórico persistente.
- **Argumentos de processo**: `-v nome=valor` do `psql` aparece em `ps aux` enquanto o processo roda (mesma exposição que qualquer argumento de linha de comando) — para produção, preferir passar via variável de ambiente e `\set senha \`:ENV_VAR\`\`-style, ou aceitar a janela curta de exposição em `ps` como risco residual, dado que o resto do pipeline (backup/restore) já usa variáveis de ambiente para `DATABASE_URL`/`BACKUP_ENCRYPT_PASSPHRASE` por esse mesmo motivo. Registrado como risco residual (seção 7), não eliminado por completo nesta correção.
- **Logs**: nenhum dos 4 scripts imprime a senha em nenhuma saída — reconfirmado lendo cada um.
- **Git**: `scripts/neon-backup-reader/*.sql` não contêm nenhum segredo literal — só placeholders e variáveis.
- **Revogação após uso**: `revogar.sql`, seção 4 — testado.

## 7. TLS (seção 3.4 do briefing)

**O que foi resolvido localmente**: confirmado, por teste direto contra o Postgres local (que não tem TLS habilitado), que `sslmode=require` **falha fechado** — nunca aceita silenciosamente uma conexão em texto plano quando TLS é exigido:
```
psql: error: connection to server at "localhost" (::1), port 5432 failed: server does not support SSL, but SSL was required
```
Isso prova que o parâmetro é de fato **enforced pelo cliente** (`libpq`), não apenas documentação — se alguém esquecer de incluir `sslmode=require` na connection string de `backup_reader`, a conexão simplesmente aceita texto plano sem avisar (comportamento padrão do `sslmode=prefer`, que é o default do `libpq` quando o parâmetro não é especificado) — por isso a recomendação é **sempre incluir `sslmode` explicitamente** na connection string usada para backup, nunca confiar no default.

**`sslmode=require` vs. `sslmode=verify-full`**:
- `require`: exige TLS, mas não valida a identidade do servidor (vulnerável a man-in-the-middle se o DNS/rede estiver comprometido).
- `verify-full`: exige TLS **e** valida que o certificado do servidor corresponde ao hostname **e** foi emitido por uma CA confiável — a opção mais forte.
- A Neon usa certificados emitidos por uma autoridade publicamente confiável (não autoassinados) — isso significa que `verify-full` deveria funcionar usando o **CA bundle padrão do sistema operacional** (o mesmo que qualquer navegador usa), sem precisar baixar/configurar um certificado customizado (`sslrootcert`). **Recomendação: usar `sslmode=verify-full`** na connection string de `backup_reader`, não apenas `require`.
- **Não verificado nesta sessão** (sem acesso à connection string real de produção): se o host na connection string da Neon bate exatamente com o Common Name/SAN do certificado apresentado (prática padrão da Neon, mas não confirmada contra o ambiente real deste projeto especificamente).

**Teste preparado para quando houver acesso real**:
```bash
# Deve suceder (verify-full, certificado válido esperado):
psql "postgresql://backup_reader:<senha>@<host-neon>/<banco>?sslmode=verify-full" -c "SELECT 1;"

# Deve FALHAR se alguém apontar para um host errado/não-Neon (prova que verify-full está realmente validando, não só aceitando qualquer TLS):
psql "postgresql://backup_reader:<senha>@localhost/<banco>?sslmode=verify-full" -c "SELECT 1;"
```

## 8. Impacto operacional (seção 3.5 do briefing) — reconfirmado, sem lacuna nova

Ver `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md`, seção 10 — nenhuma mudança desde a execução anterior: `pg_dump` não bloqueia escritas (MVCC), pode retardar `VACUUM` durante sua execução (efeito temporário), volume real nunca medido. Nenhuma afirmação de "impacto zero" é feita.

## 9. Riscos residuais

1. Senha passada via `-v` fica visível em `ps aux` durante a execução do `psql` (seção 6) — mitigação parcial (janela curta), não eliminação total.
2. `sslmode=verify-full` contra o host real da Neon não foi testado (sem acesso) — recomendado, não confirmado.
3. Nome exato da role administrativa (`role_migracoes`) não confirmado contra o ambiente real — `descobrir-role-migracoes.sql` existe exatamente para fechar essa lacuna quando autorizado.

## 10. Dependências reais (inalteradas)

Acesso ao painel/SQL Editor Neon com privilégio administrativo — esta sessão não possui.

## 11. Etapas operacionais (seção 6 do briefing), com o que já está pronto

| Etapa | Pronta para execução? |
|---|---|
| A — Confirmação do ambiente | Script pronto (`descobrir-role-migracoes.sql`), só-leitura de metadados, seguro para rodar com a `DATABASE_URL` atual |
| B — Criação da role | SQL pronta e testada (`provisionar.sql`) — aguarda autorização e acesso ao painel |
| C — Validação de acesso | `verificar.sql` pronto e testado |
| D — Backup real | `scripts/backup-postgres.sh` já testado com a role mínima nesta fase |
| E — Encerramento/revogação | `revogar.sql` pronto e testado, idempotente, seguro com sessões ativas |

## 12. Critérios de sucesso

- [x] SQL revisada e **corrigida** (bug de substituição de variável).
- [x] Criação da role simulada (ambiente descartável).
- [x] Revogação simulada, incluindo o caso de falha sem ordem correta.
- [x] Permissões mínimas comprovadas (leitura total, escrita zero).
- [x] Scripts seguros (sem segredo em log, sem segredo versionado).
- [x] TLS — mecanismo de enforcement confirmado localmente; validação contra o host real pendente de acesso.
- [x] Procedimento real documentado, dividido nas 5 etapas independentes pedidas.
- [x] Dependências do painel Neon explícitas.
- [x] Nenhum problema local conhecido sem tratamento.

---

## RELATÓRIO FINAL

**A.** Dois problemas reais identificados e resolvidos: (1) substituição de variável do `psql` não funciona dentro de `DO $$ $$` — corrigido com `\gset`/`\if`; (2) formato do valor de senha em `-v` estava duplicando aspas — corrigido.

**B./C.** SQL definitivas de criação/revogação: `scripts/neon-backup-reader/provisionar.sql` e `revogar.sql`.

**D.** Arquivos alterados: 4 novos scripts SQL (seção 2); nenhum arquivo de aplicação tocado.

**E.** Testes: 11 cenários (seção 5), todos em banco/role descartáveis, nenhum contra produção.

**F.** Segurança: seção 6 — sem lacuna nova, um risco residual registrado (exposição em `ps aux`).

**G.** TLS: `sslmode=require` confirmado fail-closed; `sslmode=verify-full` recomendado, não verificado contra o Neon real.

**H.** Riscos operacionais: seção 9.

**I.** Integridade do Git: HEAD `a570b6e` preservado; 4 arquivos novos, nenhum existente alterado.

**J.** Pendências exclusivas de produção: acesso ao painel Neon (criar a role real, confirmar `role_migracoes`, testar TLS contra o host real).

**K.** Procedimento exato para o proprietário: seção 11 (5 etapas), com os scripts já prontos para cada uma.

**L.** Solicitação de autorização: idêntica à de `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md` — criar `backup_reader` no Neon real e, na sequência, executar o primeiro backup real. Nada disso foi executado nesta fase.

---

## VEREDITO: FASE 127-A2 — PENDÊNCIAS TÉCNICAS RESOLVIDAS; EXECUÇÃO REAL DO BACKUP NEON AGUARDANDO AUTORIZAÇÃO.

Dois bugs reais foram encontrados e corrigidos nesta execução (substituição de variável do `psql` dentro de blocos `DO`, formato da senha em `-v`) — a SQL anterior teria falhado na primeira execução real. Nenhuma senha Neon foi alterada; nenhuma role real foi criada; nenhum dado de produção foi acessado.
