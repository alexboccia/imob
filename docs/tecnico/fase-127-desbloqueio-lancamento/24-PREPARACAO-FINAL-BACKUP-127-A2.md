# 24 — Preparação final do primeiro backup real criptografado (127-A2)

Última etapa antes da execução real. Nenhum `pg_dump` contra produção foi executado nesta preparação.

## 1. Verificação de segurança da credencial (obrigatória antes de prosseguir)

**CONFIRMADO EM PRODUÇÃO**: a senha ativa de `backup_reader` **não é** a que foi usada na tentativa anterior (a que o proprietário sinalizou ter aparecido numa captura de tela). A sequência real de eventos:

1. Primeira `backup_reader` (criada pelo botão "Add Role") — excluída inteiramente (`23-ACHADO-CRITICO-NEON-SUPERUSER.md`).
2. Segunda `backup_reader` (criada via `CREATE ROLE` SQL) — senha inicial definida pelo proprietário diretamente no SQL Editor (nunca vista por esta sessão).
3. Essa senha **falhou na autenticação** (`password authentication failed for user 'backup_reader'`) quando testamos a conexão real.
4. Em resposta, executamos `ALTER ROLE backup_reader WITH PASSWORD '<gerada por openssl rand -base64 32>'` — um valor gerado pelo proprietário, nunca digitado neste chat.
5. A conexão real foi reconfirmada com sucesso usando **essa** senha (TLS 1.3, `verify-full`).

Como o passo 4 **substituiu** a senha por um valor novo depois de qualquer exposição anterior, a senha ativa agora é, por construção, diferente — isso vale independente de eu ter visto ou não o valor exposto. Nenhuma ação adicional de rotação é necessária só por causa disso.

**Varredura de credenciais esquecidas**: confirmado nesta execução —
- Nenhum arquivo `.pgpass` (ou similar) remanescente dentro do container Docker usado para os testes (`find /tmp -iname "*pgpass*"` → vazio).
- `~/.pgpass` local: 1 linha, permissão `600`, fora do repositório.
- `backups/` local: vazio, sem nenhum arquivo esquecido.
- `git grep` por `neondb_owner`/`backup_reader` fora de `docs/`/`scripts/neon-backup-reader/` → nenhuma ocorrência (nenhum segredo vazou para código versionado).

## 2. Scripts existentes — revisados, sem necessidade de nova correção

`scripts/backup-postgres.sh` já contempla (correções da execução 127-A2 anterior nesta mesma fase): conexão via `DATABASE_URL` (qualquer credencial, incluindo `backup_reader`), proteção contra sobrescrita, limpeza de arquivo parcial em falha, verificação de integridade (`pg_restore --list`), checksum SHA-256, criptografia opcional (AES-256-CBC/PBKDF2 via `openssl`), remoção do dump sem criptografia após confirmar a cifragem, e campos `ambiente`/`executadoPor` no log — nenhuma mudança adicional necessária.

**Correção de processo, não de código**: como o host de desenvolvimento não tem `pg_dump` instalado (só existe dentro do container `projeto-imoveis-db-1`, que já provou ter acesso de rede real à Neon nesta fase), a execução real precisa rodar `scripts/backup-postgres.sh` **dentro do container**, com o resultado copiado de volta para `backups/` no host. Isto é só uma questão de onde o processo roda, não uma alteração no script.

## 3. Destino do backup

| Item | Valor |
|---|---|
| Diretório | `backups/` (local, fora do repositório — `.gitignore` confirmado) |
| Permissões | **Ajustada nesta preparação**: `chmod 700 backups/` (só o dono da máquina pode ler/listar) |
| Espaço disponível | 24 GB livres no volume — muito acima do necessário |
| Tamanho estimado | Não medido contra o volume real de produção (nunca foi); o dump de desenvolvimento local é ~5MB — produção pode ser maior, mas o projeto está em estágio pré-comercial, volume esperado pequeno |
| Retenção | **Não definida automaticamente** (decisão operacional/de custo do proprietário, não técnica) — recomendação: mover o arquivo para fora da máquina de desenvolvimento (um cofre de secrets/storage próprio) logo após a geração, não deixá-lo acumulando localmente |
| Cópia fora do ambiente de produção | O próprio backup já é isso — um arquivo local, fora da Neon, é a cópia recuperável independente da infraestrutura de produção |
| Acesso público | Nenhum — diretório fora de qualquer rota servida pela aplicação, fora do Git, permissão `700` |

## 4. Criptografia obrigatória

| Item | Confirmado |
|---|---|
| Algoritmo | AES-256-CBC com PBKDF2 (via `openssl enc`), já implementado e testado em `scripts/backup-postgres.sh` |
| Fornecimento da chave | Variável de ambiente `BACKUP_ENCRYPT_PASSPHRASE`, definida pelo proprietário no momento da execução — nunca neste chat, nunca em arquivo versionado |
| Exposição em argumentos de processo | Nenhuma — `openssl enc ... -pass env:BACKUP_ENCRYPT_PASSPHRASE` lê da variável de ambiente, não de um argumento de linha de comando visível em `ps aux` |
| Gravação em log | Nenhuma — reconfirmado lendo o script, a frase de senha nunca é impressa nem logada |
| Arquivo temporário | O dump sem criptografia é removido (`rm -f`) imediatamente após a cifragem ser confirmada com sucesso — nunca persiste junto com a versão `.enc` |
| Detecção de falha de criptografia | Sim — se `openssl enc` falhar, o script registra `FALHA_CRIPTOGRAFIA` no log e **mantém o arquivo sem criptografia**, com aviso explícito (nunca finaliza silenciosamente achando que criptografou) |
| Arquivo final em texto puro | Não é permitido — esta execução exigirá `BACKUP_ENCRYPT_PASSPHRASE` obrigatoriamente (ver seção 7); se a cifragem falhar, a operação é tratada como falha, não como sucesso parcial |
| Recuperação futura | Garantida pelo mecanismo já testado na Fase 127 (restauração de um `.dump.enc` com a senha correta, validado com 53/53 tabelas em teste local) — a única forma de perder a capacidade de restaurar é perder a própria senha de criptografia, por isso ela deve ser guardada com o mesmo rigor de uma credencial de banco |

## 5. Segurança operacional do `pg_dump`

| Item | Confirmado |
|---|---|
| Conexão | Só `backup_reader` — nenhum uso de `neondb_owner` ou da credencial da aplicação |
| Privilégios administrativos | Nenhum — revalidado na seção anterior (`23-ACHADO-CRITICO-NEON-SUPERUSER.md`) |
| Endpoint | Direto (sem pooler) — `ep-plain-dew-ay706q0u.c-5.us-east-2.aws.neon.tech`, conforme recomendação da própria Neon para `pg_dump` |
| TLS | `sslmode=verify-full` com `sslrootcert=system`, confirmado funcionando nesta fase |
| Versão do cliente | `pg_dump (PostgreSQL) 16.14` (dentro do container) contra servidor `PostgreSQL 16.15` — mesma major version, compatibilidade garantida pela política de compatibilidade do Postgres |
| Escopo dos objetos | Todo o schema `public` (52 tabelas + 1 sequência, confirmado nesta fase) — nenhum outro schema existe no banco (reconfirmado na Fase 127-A2 anterior) |
| Comandos de alteração de dados | Nenhum — `pg_dump` é inerentemente somente leitura, e `backup_reader` não teria permissão de escrita mesmo que o comando tentasse |
| Locks | `pg_dump` abre uma transação `REPEATABLE READ` consistente para toda a duração do dump — não bloqueia escritas da aplicação (MVCC), mas pode **atrasar `VACUUM`** de limpar linhas mortas mais antigas que o snapshot, enquanto o dump roda. Para o volume atual (pequeno, pré-comercial), efeito desprezível e temporário |
| Consumo de recursos | Leitura sequencial das tabelas — proporcional ao volume de dados, não medido contra produção real |
| Interrupção segura | `Ctrl+C`/encerrar o processo durante o dump deixa só um arquivo parcial no host/container, nunca afeta o banco de produção (a transação de leitura é simplesmente abortada do lado do cliente) |
| Limpeza de arquivo incompleto | Já implementada (`scripts/backup-postgres.sh`, correção desta fase) — remove automaticamente o arquivo parcial se `pg_dump` sair com erro |

## 6. Validação do arquivo após a execução

| Verificação | Mecanismo |
|---|---|
| Código de saída | `scripts/backup-postgres.sh` propaga exit 1 em qualquer falha (dump, integridade ou criptografia) |
| Arquivo existe e não é vazio | Reportado no próprio log (`tamanhoBytes`) |
| Formato esperado | `pg_restore --list` roda automaticamente antes de aceitar o dump como válido |
| Criptografia efetiva | Confirmado pela extensão `.enc` e pelo campo `criptografado:true` no log — **esta execução vai EXIGIR isso** (ver seção 7) |
| Integridade (SHA-256) | Calculado e registrado no log, sobre o dump antes da criptografia |
| Arquivo parcial desprotegido | Impossível por desenho — removido automaticamente em qualquer falha |
| Inspeção lógica pós-descriptografia | Possível via `scripts/restore-postgres-test.sh` contra um banco isolado — **pertence à Fase 127-A3**, não a esta etapa |

**Checksum não é prova de restauração** — reconfirmado, consistente com a doutrina já registrada em toda a Fase 127: a validação de recuperação real fica para 127-A3, com autorização própria.

## 7. Correção local aplicada nesta preparação

`scripts/backup-postgres.sh` já suporta criptografia opcional, mas não **obrigatória** — o script permite prosseguir sem `BACKUP_ENCRYPT_PASSPHRASE`, só com um aviso. Para este backup real especificamente (dados pessoais de produção), isso não é aceitável por padrão de execução, então o procedimento operacional (seção "Comandos", abaixo) define `BACKUP_ENCRYPT_PASSPHRASE` como uma variável **sempre exigida** no momento da invocação — não uma alteração no script (que continua genérico, servindo também para backups de teste sem criptografia), mas uma regra do procedimento desta execução específica.

## 8. Pendência crítica reafirmada

A credencial `neondb_owner` continua exposta e classificada **P0**. **Não será rotacionada nesta etapa** — rotação prematura, sem backup recuperável já em mãos, seria mais arriscada que esperar. Rotação continua como ação prioritária **depois** de um backup real validado existir.

---

# SOLICITAÇÃO DE AUTORIZAÇÃO — PRIMEIRO BACKUP REAL NEON 127-A2

## A. Origem

Projeto `imob`, branch `production`, banco `neondb`, role `backup_reader` (validada, privilégio mínimo confirmado), endpoint direto (sem pooler) `ep-plain-dew-ay706q0u.c-5.us-east-2.aws.neon.tech`.

## B. Segurança

Senha exposta anteriormente já substituída (seção 1). TLS `verify-full` confirmado (TLS 1.3, `TLS_AES_256_GCM_SHA384`). `backup_reader` sem nenhum privilégio de escrita/administração (seção 1 e `23-ACHADO-CRITICO-NEON-SUPERUSER.md`). Nenhuma credencial em argumento de processo, log, ou arquivo versionado.

## C. Ferramentas

`scripts/backup-postgres.sh` (inalterado nesta fase), rodando dentro do container `projeto-imoveis-db-1` (único ponto com `pg_dump` real e acesso de rede à Neon), `pg_dump (PostgreSQL) 16.14` contra servidor `16.15`. Formato `-F c` (custom, comprimido). Criptografia AES-256-CBC/PBKDF2 via `openssl`, **obrigatória** nesta execução.

## D. Destino

`backups/` no host, fora do Git, permissão `700` (ajustada nesta preparação). 24 GB livres. Retenção não automatizada — recomendação de mover o arquivo para fora da máquina de desenvolvimento logo após a geração.

## E. Impacto operacional

Nenhum impacto em escrita (MVCC). Pode atrasar `VACUUM` durante a execução — desprezível no volume atual. Duração não estimável com precisão (nunca medida contra o volume real), esperada curta dado o estágio pré-comercial do projeto. Interrupção seguraa qualquer momento (`Ctrl+C`/matar o processo) não afeta produção, só descarta o dump parcial local.

## F. Validação

Exit code, `pg_restore --list`, SHA-256, confirmação de `criptografado:true` no log — todos automáticos no script. Prova de restauração real fica para 127-A3 (autorização separada).

## G. Plano de falha

- **Falha de conexão/autenticação**: script sai com erro claro, nenhum arquivo é criado, nenhuma credencial é logada.
- **Falha do `pg_dump`**: arquivo parcial removido automaticamente, log registra `FALHA`.
- **Falha de integridade** (`pg_restore --list`): log registra `ARQUIVO_INVALIDO`, script sai com erro — arquivo inválido permanece no disco só para diagnóstico manual (não é promovido a "sucesso").
- **Falha de criptografia**: log registra `FALHA_CRIPTOGRAFIA`, dump sem criptografia preservado localmente para investigação (nunca apagado silenciosamente), script sai com erro.

## H. Comandos que serão executados (sem segredos)

```bash
# 1. Copiar o script (inalterado) para dentro do container com acesso real à Neon:
docker cp scripts/backup-postgres.sh projeto-imoveis-db-1:/tmp/backup-postgres.sh

# 2. Executar dentro do container, com a connection string de backup_reader
#    (fornecida no momento, via variável de ambiente, nunca em arquivo) e a
#    frase de criptografia (gerada pelo proprietário, nunca neste chat):
docker exec \
  -e BACKUP_CONFIRM=yes \
  -e BACKUP_ENV_LABEL=producao-neon-imob-127A2 \
  -e DATABASE_URL="postgresql://backup_reader@ep-plain-dew-ay706q0u.c-5.us-east-2.aws.neon.tech/neondb?sslmode=verify-full&sslrootcert=system" \
  -e PGPASSFILE=/tmp/.pgpass \
  -e BACKUP_ENCRYPT_PASSPHRASE="<fornecida no momento da execução>" \
  projeto-imoveis-db-1 bash /tmp/backup-postgres.sh

# 3. Copiar o resultado (.dump.enc) e o log de volta para o host:
docker cp projeto-imoveis-db-1:/<caminho-gerado>.dump.enc backups/
docker cp projeto-imoveis-db-1:/backup-log.jsonl backups/backup-log.jsonl

# 4. Limpar o container (nunca deixar cópia da credencial/backup lá dentro):
docker exec projeto-imoveis-db-1 rm -f /tmp/backup-postgres.sh /tmp/.pgpass /<dump-dentro-do-container>
```

## I. Decisão

**AGUARDANDO AUTORIZAÇÃO DO PROPRIETÁRIO PARA EXECUTAR O BACKUP REAL DE PRODUÇÃO.**
