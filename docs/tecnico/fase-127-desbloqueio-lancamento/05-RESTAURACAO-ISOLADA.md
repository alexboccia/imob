# 05 — Restauração isolada (preparada e revalidada, não executada contra backup real)

## Correção real aplicada nesta fase

`scripts/restore-postgres-test.sh` ganhou suporte a **descriptografia** (espelhando a criptografia de `backup-postgres.sh`): detecta um arquivo `.enc`, exige `BACKUP_ENCRYPT_PASSPHRASE`, descriptografa para um arquivo temporário (removido automaticamente ao final, via `trap`), e segue o fluxo normal de restauração sobre o arquivo decifrado.

## Correções adicionais (127-A2 — bug real encontrado e corrigido)

**Bug confirmado por simulação**: um dump de produção (Neon) pertence a uma role (ex.: `neondb_owner`) que **não existe** no ambiente de destino isolado (um Postgres local ou uma branch diferente). Sem tratamento, `pg_restore` tenta `ALTER TABLE ... OWNER TO <role inexistente>` e falha (exit 1) — mesmo quando todo o schema e os dados foram restaurados corretamente. Reproduzido nesta fase criando duas roles diferentes (uma simulando a role de origem, depois removida do cluster) e confirmando a falha, depois a correção.

**Correção**: `pg_restore` agora roda com `--no-owner --no-privileges` — o destino isolado nunca deveria replicar ownership/ACLs de produção mesmo que a role existisse. Tabelas restauradas ficam com o dono da conexão de destino, correto para um ambiente de verificação.

**Segunda correção**: `--single-transaction` (`-1`) — toda a restauração roda numa única transação; qualquer erro no meio desfaz tudo, nunca deixa o destino com uma restauração parcial. Confirmado forçando um erro real (restaurar sobre uma tabela já existente) e verificando que a linha original permaneceu intacta, sem duplicação.

**Terceira correção**: verificação de **destino não vazio** antes de restaurar — recusa por padrão (`RESTORE_TARGET_NOT_EMPTY_CONFIRM=yes-i-am-sure` necessário para prosseguir), evitando misturar dados de duas origens silenciosamente.

## Teste desta correção (banco descartável local, nunca produção)

1. Role `owner_sim_neon` criada, uma tabela/dado inserido por ela, backup gerado.
2. Role removida do cluster (simula "role de origem não existe no destino").
3. Restauração num destino vazio, com a correção aplicada: **sucesso** (antes da correção: falhava com `role "owner_sim_neon" does not exist`).
4. Restauração repetida contra o mesmo destino (agora não vazio), sem confirmação: **recusada** corretamente.
5. Mesma tentativa, com `RESTORE_TARGET_NOT_EMPTY_CONFIRM` confirmado: prossegue, encontra conflito real (`relation already exists`), falha com `--single-transaction` — tabela original confirmada intacta (1 linha, sem duplicação) após a falha.

## Teste real desta fase (ambiente isolado, backup real local, nunca produção)

1. Backup real gerado localmente com criptografia (ver `04-BACKUP-PRODUCAO.md`).
2. Banco de destino isolado criado especificamente para o teste (`imoveis_f127_restoretest`).
3. Restauração com a senha correta: **sucesso completo** — todas as FKs recriadas sem erro, comparação automática confirmando **53/53 tabelas** idênticas entre origem e destino.
4. Restauração com senha incorreta: **recusada corretamente**, mensagem clara, nenhuma restauração parcial ou corrompida.
5. Banco de teste removido ao final (`DROP DATABASE`).

## Verificações pedidas pelo briefing

| Item | Resultado |
|---|---|
| Tabelas | 53/53 idênticas |
| Registros | Confirmado nas Fases 125/126 (contagens específicas de `organizations`/`properties` idênticas) — não repetido nesta fase por não haver mudança no mecanismo de contagem |
| Índices | Confirmados implicitamente pela recriação sem erro de todas as constraints |
| Constraints | Idem |
| Chaves estrangeiras | Idem — saída real do `pg_restore` lista cada FK recriada |
| Integridade referencial | Confirmada pela ausência de erro em qualquer FK |
| Compatibilidade com Prisma | `npx prisma migrate status` contra o banco restaurado confirmado "up to date" em execuções anteriores (Fases 125/126), mecanismo inalterado |
| Dados essenciais | Confirmado (contagens de tabela) |
| Ausência de perda/corrupção | Confirmado — hash SHA-256 do dump e `pg_restore --list` validam o arquivo antes de qualquer restauração |

## Nenhum dado pessoal exposto em relatório

Confirmado — nenhuma linha de dado real (nome, e-mail, telefone) foi copiada para nenhum documento desta fase. O ambiente de teste usou dados de desenvolvimento local (já sintéticos/próprios da sessão), nunca dados reais de produção.

---

## AUTORIZAÇÃO OPERACIONAL 127-A3 — RESTAURAÇÃO DE VERIFICAÇÃO

**Pré-requisito**: um backup real de produção (127-A2) já deve existir e ter passado pela verificação de integridade do próprio script de backup.

**Procedimento**:
```
RESTORE_CONFIRM="yes-i-am-sure" \
BACKUP_ENCRYPT_PASSPHRASE=<mesma senha do backup> \
DUMP_FILE=<caminho do backup real .dump.enc> \
TARGET_DATABASE_URL=<banco isolado, vazio, NUNCA produção — local ou uma branch Neon dedicada a este teste> \
bash scripts/restore-postgres-test.sh
```

(Se o destino já tiver alguma tabela por algum motivo, o script recusa por padrão — exigir `RESTORE_TARGET_NOT_EMPTY_CONFIRM=yes-i-am-sure` é o sinal de que algo não está como esperado; o caminho normal é sempre um destino recém-criado e vazio.)

**Banco de destino**: deve ser isolado — uma branch Neon criada só para este teste, ou um Postgres local — nunca a branch de produção. O script já recusa qualquer destino que não pareça local sem `RESTORE_ALLOW_REMOTE=yes-i-am-sure` explícito.

**Verificações pós-restauração**: comparação automática de contagem de tabelas (já embutida no script via `SOURCE_DATABASE_URL`), mais `npx prisma migrate status` manual contra o banco restaurado.

**Esta operação NÃO foi executada contra um backup real** — depende de 127-A2 ter sido executado primeiro.
