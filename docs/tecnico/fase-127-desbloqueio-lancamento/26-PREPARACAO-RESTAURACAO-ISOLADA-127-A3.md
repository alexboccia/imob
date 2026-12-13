# 26 — Preparação da restauração isolada (127-A3)

Continuação direta de `25-BACKUP-REAL-EXECUTADO-127-A2.md`. Nenhuma nova extração de produção foi feita. Nenhuma descriptografia do backup real ocorreu nesta preparação.

## 1. Baseline da Fase 127-A2 (reconfirmado, não reexecutado)

Ver `25-BACKUP-REAL-EXECUTADO-127-A2.md` — arquivo `backups/backup-20261015T010932Z.dump.enc`, 202.016 bytes, AES-256-CBC/PBKDF2, 429 entradas no índice/52 tabelas com dados, produção pela role `backup_reader` (privilégio mínimo validado).

## 2. Evidência de existência e integridade do backup (CONFIRMADO)

| Verificação | Resultado |
|---|---|
| Arquivo existe | Sim — `backups/backup-20261015T010932Z.dump.enc` |
| Dono | `alexboccia` |
| Permissão | `600` |
| Tamanho | 202.016 bytes |
| SHA-256 do arquivo `.enc` (recalculado agora) | `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624` |

**Nota sobre dois hashes diferentes, nenhum deles errado**: o log da execução 127-A2 registra `sha256DoDump: a33aed66...` — esse é o hash do **dump antes da criptografia** (por desenho do script, calculado assim para permitir verificar o conteúdo independente da senha de cifragem). O hash acima (`b544ca39...`) é do **arquivo `.enc` final em disco** — são dois artefatos diferentes do mesmo backup, não uma divergência.

## 3. Proteção da frase de criptografia

| Verificação | Resultado |
|---|---|
| Arquivo `~/.backup_encrypt_passphrase` existe | Sim |
| Dono | `alexboccia` |
| Permissão | `600` |
| Versionado no Git | Não (confirmado, `git status` não acusa nada relacionado) |
| Cópias remanescentes em containers | Nenhuma (busca por `*passphrase*`/`.pgpass` em todo o container `projeto-imoveis-db-1` — vazio) |
| Enviado a serviço externo | Não |
| Guardado em cofre de senhas (Keychain/1Password/Bitwarden) | **CONFIRMADO PELO PROPRIETÁRIO** (2026-10-14) — frase salva num cofre de senhas. Conteúdo nunca visto ou solicitado por esta sessão. |

## 4. Segunda cópia do backup

**Destino escolhido pelo proprietário**: iCloud Drive (já configurado nesta máquina, sem custo adicional, sincronização automática — a Apple só vê o conteúdo já cifrado, nunca o dump em claro).

| Ação | Resultado |
|---|---|
| Pasta criada | `~/Library/Mobile Documents/com~apple~CloudDocs/backups-imob-neon-127A2/`, permissão `700` |
| Arquivo copiado | Só o `.enc` (`cp -n`, nunca sobrescreve) — a descriptografia nunca ocorreu para fazer esta cópia |
| Permissão da cópia | `600` |
| SHA-256 do original | `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624` |
| SHA-256 da cópia | `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624` — **idêntico** |
| Tamanhos | 202.016 bytes em ambos — **idêntico** |
| Tipo de arquivo confirmado | `openssl enc'd data with salted password` (ainda cifrado, não é texto legível) |

**CONFIRMADO**: segunda cópia íntegra e independente da máquina de desenvolvimento original (via sincronização iCloud).

## 5. Ambiente isolado de restauração (preparado, VALIDADO LOCALMENTE)

| Item | Valor |
|---|---|
| Destino | Banco `fase127a3_restauracao_isolada`, dentro do container Docker local `projeto-imoveis-db-1` (o mesmo usado para testes locais em toda a Fase 127 — nunca com rota de rede até a Neon) |
| Estado inicial | Confirmado vazio (`\dt` → nenhuma relação) |
| Versão PostgreSQL do destino | `16.14` (Alpine, local) |
| Versão PostgreSQL da origem (Neon, confirmada na 127-A2) | `16.15` |
| Compatibilidade | Mesma major version (16) — `pg_restore`/`pg_dump` são compatíveis entre versões menores da mesma major, por garantia do próprio projeto PostgreSQL |
| Isolamento de rede | Confirmado — nenhuma variável de ambiente relacionada à Neon existe no container (`printenv \| grep -i neon` → vazio) |
| Não é produção | Confirmado — banco criado especificamente para este teste, nome inequívoco (`fase127a3_restauracao_isolada`), nenhuma credencial administrativa de produção envolvida |

## 6. Revisão do script de restauração (reconfirmação — já implementado e testado na Fase 127-A2, nenhuma mudança necessária)

`scripts/restore-postgres-test.sh` já garante todos os itens pedidos nesta etapa:

| Requisito | Onde está implementado |
|---|---|
| Identificação explícita do destino | `echo "Destino (redigido): ..."` antes de restaurar |
| Bloqueio de hostname remoto por padrão (inclui qualquer produção, não só Neon) | Linha 51 — exige `RESTORE_ALLOW_REMOTE=yes-i-am-sure` para qualquer destino que não seja `localhost`/`127.0.0.1` |
| Bloqueio de `DATABASE_URL` de produção | Linha 58 — recusa se `TARGET_DATABASE_URL == DATABASE_URL` |
| Recusa de banco não vazio | Linha 72 — exige `RESTORE_TARGET_NOT_EMPTY_CONFIRM=yes-i-am-sure` (não será necessário aqui, destino já está vazio) |
| Compatibilidade de versões | `pg_restore --no-owner --no-privileges` tolera diferenças de ownership/ACL entre origem e destino (ver `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md` para a evidência original do bug que isso corrige) |
| Descriptografia segura | Arquivo temporário via `mktemp`, `trap 'rm -f ...' EXIT` — removido mesmo em falha |
| Ausência de credenciais em log | Função `redigir()` aplicada em toda saída que toca a connection string |
| Tratamento de erro | `set -euo pipefail` + verificações explícitas em cada etapa |
| Limpeza de temporários | `trap` cobre o arquivo descriptografado |
| Preservação do backup original | O script só **lê** `DUMP_FILE` — nunca escreve, move ou apaga o arquivo de origem |
| Proteção contra execução acidental em produção | Os dois guards de hostname/URL acima, combinados |

**`pg_restore --no-owner --no-privileges --single-transaction` confirmado adequado**: testado extensivamente na Fase 127-A2 com dumps reais de desenvolvimento (53/53 tabelas) e com um cenário deliberado de ownership cruzado — nenhuma extensão, dependência externa ou objeto fora de `public` existe no schema real (reconfirmado em `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md`, seção 2), então não há nenhum objeto que o `pg_restore` precisaria tratar de forma especial.

## 7. Plano de validação

**A. Restauração técnica**: `pg_restore` sai com código 0; comparação de contagem de tabelas (origem vs. destino) via `SOURCE_DATABASE_URL` (mecanismo já embutido no script); confirmação manual de índices/constraints/FKs pela própria saída verbosa do `pg_restore -v` (lista cada objeto criado).

**B. Consistência**: 52 tabelas esperadas (igual à origem); contagem agregada de linhas por tabela comparada entre origem (dump) e destino, sem exibir conteúdo — só números; nenhuma mensagem de erro de FK/constraint na saída do `pg_restore`.

**C. Recuperabilidade**: arquivo original (`backups/backup-...dump.enc`) intacto após o teste (nunca é modificado pelo processo de restauração); segunda cópia (iCloud) intacta; banco restaurado acessível localmente para inspeção técnica (schema/contagens), nunca para extração de dados pessoais em relatório.

**Critério explícito de sucesso — não apenas existência de tabelas**: a validação exige que a contagem de linhas restauradas corresponda à contagem de linhas no dump original (extraída via `pg_restore --list` ou consulta direta ao banco restaurado), não apenas a presença das 52 tabelas vazias.

## 8. Riscos e medidas de segurança

| Risco | Mitigação |
|---|---|
| Exposição de dados pessoais reais durante a inspeção | Validação por contagens agregadas, nunca `SELECT *`; nenhum dado de linha específica em nenhum documento ou mensagem |
| Banco de teste acessível externamente | Container Docker local, porta só mapeada para `localhost` (configuração padrão do `docker-compose.yml` deste projeto, inalterada) |
| Confusão entre banco de teste e produção | Nome do banco inequívoco (`fase127a3_restauracao_isolada`), guards do script (seção 6) |
| Vazamento da frase de criptografia durante o teste | Fornecida só via variável de ambiente no momento da execução, nunca em arquivo versionado ou log |
| Conexão indevida da aplicação ao banco restaurado | Não será feita — este teste é puramente de infraestrutura/schema, nenhum processo da aplicação (Next.js) será apontado para este banco |

## 9. Pendências

1. ~~Confirmação do proprietário de que a frase de criptografia foi guardada em cofre de senhas~~ — **confirmado 2026-10-14**. O arquivo local `~/.backup_encrypt_passphrase` foi removido do disco pelo proprietário (confirmado — `ls` retorna "No such file or directory"); a única cópia da frase agora vive no cofre de senhas.
2. ~~Autorização explícita para descriptografar e restaurar~~ — **executada e validada com sucesso**, ver `27-RESTAURACAO-ISOLADA-EXECUTADA-127A3.md`.
3. Rotação de `neondb_owner` — reafirmada como P0, agora com o pré-requisito (backup recuperável) satisfeito.

---

# SOLICITAÇÃO DE AUTORIZAÇÃO — RESTAURAÇÃO ISOLADA 127-A3

## A. Backup de origem

`backups/backup-20261015T010932Z.dump.enc` — 202.016 bytes, AES-256-CBC/PBKDF2, SHA-256 `b544ca39406fe5177c0c7932ce6475c5fe4ceb13a2ca12a7851582106989d624`.

## B. Proteção da chave

Arquivo local (`~/.backup_encrypt_passphrase`, permissão `600`) — guarda em cofre de senhas **pendente de confirmação do proprietário** (orientação já fornecida).

## C. Segunda cópia

iCloud Drive (`~/Library/Mobile Documents/com~apple~CloudDocs/backups-imob-neon-127A2/`), hash e tamanho idênticos ao original — confirmado.

## D. Ambiente de restauração

Banco `fase127a3_restauracao_isolada`, container Docker local `projeto-imoveis-db-1`, PostgreSQL 16.14 (destino) vs. 16.15 (origem) — compatível. Sem rota de rede até a Neon. Confirmado vazio.

## E. Procedimento

`scripts/restore-postgres-test.sh`, com:
```bash
RESTORE_CONFIRM="yes-i-am-sure" \
BACKUP_ENCRYPT_PASSPHRASE="<fornecida no momento, de um arquivo protegido, nunca neste chat>" \
DUMP_FILE="backups/backup-20261015T010932Z.dump.enc" \
TARGET_DATABASE_URL="postgresql://imoveis:imoveis@localhost:5432/fase127a3_restauracao_isolada" \
bash scripts/restore-postgres-test.sh
```
(executado dentro do container, já que `pg_restore` real só existe lá — mesmo padrão operacional da Fase 127-A2)

## F. Validação

Ver seção 7 acima — contagem de tabelas, contagem de linhas por tabela (agregada, sem exibir conteúdo), ausência de erro de FK/constraint, arquivo original e cópia intactos após o teste.

## G. Segurança

Nenhum dado pessoal em relatório; nenhuma credencial em log; banco isolado, sem acesso externo; aplicação nunca conectada a este banco.

## H. Falhas

Se a restauração falhar: `--single-transaction` garante que nada fica parcialmente aplicado — o banco de destino permanece vazio, exatamente como antes. O backup original e a segunda cópia nunca são tocados pelo processo de restauração (só leitura). Em qualquer cenário, o banco de teste é descartável — `DROP DATABASE fase127a3_restauracao_isolada` limpa tudo sem nenhum efeito colateral.

## I. Decisão

**AGUARDANDO AUTORIZAÇÃO DO PROPRIETÁRIO PARA DESCRIPTOGRAFAR E RESTAURAR O BACKUP REAL EM AMBIENTE ISOLADO.**
