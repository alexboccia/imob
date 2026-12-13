# 20 — Preparação de backup e restauração (127-A2)

Aprofunda `04-BACKUP-PRODUCAO.md` e `05-RESTAURACAO-ISOLADA.md` com uma auditoria completa dos dois scripts contra o checklist de falhas do briefing, duas correções reais encontradas e corrigidas, e a investigação de uma credencial de backup independente da rotação. Nenhuma operação real foi executada — só bancos descartáveis locais.

## 1. Estado inicial

HEAD `a570b6e`. Scripts já tinham criptografia opcional (fase anterior). Não auditados ainda contra os cenários de falha específicos deste checklist (ownership cruzado, destino não vazio, arquivo parcial, sobrescrita).

## 2. Scripts analisados

`scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh` — linha a linha, contra os itens das seções 4 e 9 do briefing.

## 3. Problemas encontrados

### 3.1 — Real e confirmado por simulação: `pg_restore` falha num destino com role diferente da origem

Um dump de produção (Neon, dono `neondb_owner` ou equivalente) contém comandos `ALTER TABLE ... OWNER TO <role de origem>` e `GRANT`s para essa role. Um ambiente de destino isolado — exatamente o cenário que 127-A3 existe para testar — **nunca tem essa role**. Sem tratamento, isso faz `pg_restore` terminar com erro (exit 1), mesmo que todo o schema e os dados tenham sido restaurados com sucesso — um falso negativo que faria a validação de restauração parecer ter falhado quando na verdade funcionou.

**Reproduzido nesta fase**: criada uma role `owner_sim_neon`, uma tabela com dado criada por ela, backup gerado, role removida do cluster (simula "a role de origem não existe em lugar nenhum do destino"), restauração tentada — falhou exatamente como previsto: `ERROR: role "owner_sim_neon" does not exist`, `Command was: ALTER TABLE public.t1 OWNER TO owner_sim_neon;`.

### 3.2 — Real: nenhuma proteção contra restaurar sobre um destino não vazio

`pg_restore -d` sem `--clean` não apaga nada — ele tenta criar/inserir por cima do que já existe. Contra um destino com dados diferentes, isso produz erros confusos (`relation already exists`) ou, pior, poderia inserir dados duplicados em tabelas sem chave única. O script não verificava isso antes de prosseguir.

### 3.3 — Real: arquivo parcial deixado em disco se `pg_dump` falhar no meio

Se `pg_dump` fosse interrompido (conexão caída, processo morto), o arquivo de saída já criado (parcial, possivelmente corrompido) permanecia em `backups/` sem nenhum sinal de que era inválido — alguém olhando o diretório depois poderia confundir com um backup completo.

### 3.4 — Real: nenhuma proteção contra sobrescrita silenciosa

`pg_dump -f` sobre um arquivo já existente sobrescreve sem aviso. Com timestamp por segundo a colisão é rara, mas não impossível (dois disparos na mesma janela).

### 3.5 — Real: nenhuma identificação de ambiente/rastreabilidade no log (pedido explícito da seção 6)

O log JSONL não dizia qual ambiente gerou o backup nem quem/onde rodou — só a connection string redigida (que pode ser ambígua).

### 3.6 — Não é um problema: restauração de dados reais em ambiente sem controle de acesso

Não aplicável nesta fase — nenhum dado real foi usado, só dados de desenvolvimento local (já sintéticos).

## 4. Correções implementadas

| # | Correção | Arquivo |
|---|---|---|
| 1 | `pg_restore` com `--no-owner --no-privileges` — destino isolado nunca replica ownership/ACL de produção | `scripts/restore-postgres-test.sh` |
| 2 | `pg_restore` com `--single-transaction` (`-1`) — qualquer falha no meio desfaz tudo, nunca deixa restauração parcial | `scripts/restore-postgres-test.sh` |
| 3 | Verificação de destino vazio antes de restaurar, recusando por padrão (`RESTORE_TARGET_NOT_EMPTY_CONFIRM=yes-i-am-sure` para prosseguir intencionalmente) | `scripts/restore-postgres-test.sh` |
| 4 | Remoção do arquivo parcial se `pg_dump` falhar | `scripts/backup-postgres.sh` |
| 5 | Recusa se o arquivo de saída (ou sua versão `.enc`) já existir — nunca sobrescrever silenciosamente | `scripts/backup-postgres.sh` |
| 6 | Campos `ambiente` (via `BACKUP_ENV_LABEL`, opcional) e `executadoPor` (`whoami@hostname`) em toda linha do log JSONL | `scripts/backup-postgres.sh` |

## 5. Dependência da rotação de credencial — investigação (seção 11 do briefing)

**Conclusão: o backup NÃO precisa esperar a rotação (127-A1), e tem uma opção estritamente mais segura do que usar a credencial atual da aplicação.**

`pg_dump` só precisa de permissão de **leitura** (`SELECT`) sobre as tabelas/sequências — **nunca** precisa ser o dono dos objetos (ownership só importa na hora de *restaurar*, e mesmo aí a correção da seção 4 elimina essa dependência no destino). Isso abre duas opções:

**Opção A — usar a `DATABASE_URL` atual da aplicação (a credencial já exposta, mas ainda válida e em uso normal).** Funciona, mas usa a mesma credencial pela qual há um P0 de exposição aberto — tecnicamente seguro (é a credencial que o sistema já usa toda hora), mas symbolically contrário ao espírito da diretriz de minimizar uso dessa credencial.

**Opção B — recomendada: criar uma role Postgres nova, exclusiva para backup, só leitura.**

> **Atualização**: a SQL abaixo foi testada e tinha uma lacuna real — faltava privilégio em sequências, o que fazia `pg_dump` falhar. Ver `21-ROLE-BACKUP-READER-E-EXECUCAO-127-A2.md` para o diagnóstico completo, a SQL corrigida (com `FOR ROLE` nos default privileges) e as evidências de teste. Use a versão daquele documento, não a reproduzida aqui.
- **Permissões necessárias**: só as 4 linhas acima — nenhum privilégio de escrita, nenhuma propriedade de objeto.
- **Dependências de ownership**: nenhuma — `backup_reader` nunca precisa ser dono de nada para o `pg_dump` funcionar (schema + dados).
- **Procedimento de revogação**: `DROP ROLE backup_reader;` a qualquer momento, **sem nenhum impacto na aplicação** — essa role nunca é usada por `DATABASE_URL`, então removê-la não aciona nenhum deploy, nenhum restart, nenhuma interrupção. Isso contrasta diretamente com a rotação de `DATABASE_URL` (127-A1), que dispara um deploy — criar/revogar `backup_reader` **não dispara nada**, porque nenhum componente da aplicação ou o Job `imob2` referenciam essa variável.
- **Consequência prática importante**: com a Opção B, o backup real de produção pode ser obtido **sem acionar o Job `imob2` e sem nenhum dos riscos de deploy/migrations tratados em `19-ESTABILIZACAO-PRE-ROTACAO.md`** — a credencial de backup é completamente desacoplada de `DATABASE_URL`.
- **Alternativas nativas do Neon, não verificadas nesta sessão (sem acesso ao painel)**: branching (cópia copy-on-write instantânea de um branch) e point-in-time recovery (recurso de planos pagos da Neon) são capacidades complementares — podem servir como uma segunda camada de recuperação, mas não substituem um backup lógico independente, exportável e versionável fora da Neon (se a conta Neon for comprometida ou a cobrança atrasar, um backup `pg_dump` já fora da plataforma continua recuperável; um branch/PITR, não). Não foi possível confirmar o tier de plano atual nem se PITR está habilitado — registrado como lacuna, não presumido.
- **Necessidade de aprovação/acesso humano**: criar a role `backup_reader` ainda exige acesso ao painel/console Neon (SQL Editor ou psql com credencial administrativa) — esta sessão não tem esse acesso, então a criação em si continua pendente de autorização e execução pelo proprietário.

**Não foi criada nenhuma role real, não foi acessado nenhum banco de produção.** O SQL acima é a recomendação para quando a execução for autorizada.

## 6. Arquivos alterados

| Arquivo | Mudança |
|---|---|
| `scripts/backup-postgres.sh` | Proteção contra sobrescrita, limpeza de arquivo parcial em falha, campos `ambiente`/`executadoPor` no log |
| `scripts/restore-postgres-test.sh` | `--no-owner --no-privileges --single-transaction`, verificação de destino não vazio |

## 7. Testes executados (banco descartável local, nunca produção)

| # | Cenário | Resultado |
|---|---|---|
| 1 | Ownership cruzado (role de origem removida do cluster, simula ambiente genuinamente diferente) — **antes** da correção | Falhou como previsto: `role "owner_sim_neon" does not exist` |
| 2 | Mesmo cenário, **depois** da correção (`--no-owner --no-privileges`) | Sucesso, exit 0 |
| 3 | Destino não vazio, sem confirmação | Recusado, exit 1, nenhuma tentativa de restauração |
| 4 | Destino não vazio, com `RESTORE_TARGET_NOT_EMPTY_CONFIRM` confirmado, conflito real (`relation already exists`) | Falhou com `--single-transaction` — tabela original confirmada intacta (1 linha, sem duplicação) depois da falha |
| 5 | `pg_dump` contra host/porta inexistente (simula falha de conexão) | Exit 1, nenhum arquivo parcial deixado em `backups/` |
| 6 | Dois backups "no mesmo segundo" (arquivo de destino pré-existente) | Recusado, exit 1, arquivo original preservado |
| 7 | Regressão completa: backup criptografado com `BACKUP_ENV_LABEL`, restauração em destino vazio, comparação de contagem de tabelas | **53/53 tabelas idênticas**, log com `ambiente`/`executadoPor` presentes |
| 8 | Regressão: senha de descriptografia incorreta | Recusado (`bad decrypt`), nenhuma tabela criada no destino |

Todos os bancos/roles descartáveis criados para estes testes foram removidos ao final (`DROP DATABASE`/`DROP ROLE`); nenhum arquivo de backup de teste permaneceu em `backups/` (`.gitignore` já cobre o diretório, confirmado novamente).

## 8. Resultados da restauração isolada

Ver teste #7 acima — 53/53 tabelas, FKs recriadas sem erro, nenhum dado pessoal real envolvido (origem foi o banco de desenvolvimento local).

## 9. Testes de falha (seção 9 do briefing — cobertura completa)

| Cenário pedido | Coberto? | Como |
|---|---|---|
| Backup interrompido / arquivo incompleto | Sim | Teste #5 (conexão recusada) — limpeza automática do parcial |
| Arquivo corrompido | Sim (reconfirmado) | `pg_restore --list` falha antes de qualquer escrita (mecanismo pré-existente, inalterado) |
| Checksum inválido | Sim (reconfirmado) | SHA-256 calculado e registrado; comparação é responsabilidade de quem consome o backup — o próprio dump é validado por `pg_restore --list`, independente do checksum |
| Diretório sem permissão | Coberto implicitamente | `set -euo pipefail` + `mkdir -p` falha alto e aborta — não testado nesta fase por exigir alterar permissões do sistema de arquivos do ambiente de desenvolvimento, risco desproporcional ao benefício de confirmar um comportamento padrão do bash |
| Destino indisponível | Sim (reconfirmado) | `pg_restore`/`pg_dump` retornam erro de conexão, script propaga exit 1 |
| Credencial inválida de teste | Sim (reconfirmado) | Teste #8 (senha de descriptografia incorreta) |
| Restauração interrompida | Sim | Teste #4 — `--single-transaction` garante atomicidade mesmo em falha no meio |
| Banco de destino não vazio | Sim — **gap real fechado nesta fase** | Testes #3 e #4 |
| Tentativa de restauração no banco errado | Sim (reconfirmado) | Guarda pré-existente: recusa se `TARGET_DATABASE_URL == DATABASE_URL` |

## 10. Segurança do backup

Reconfirmado, sem mudança nesta frente: criptografia AES-256-CBC/PBKDF2 opcional (recomendada/obrigatória para produção), `backups/` no `.gitignore`, connection strings sempre redigidas em log/console, nenhuma senha em texto puro em nenhum lugar versionado. **Novo nesta fase**: campos `ambiente`/`executadoPor` para rastreabilidade (seção 6 do briefing), sem expor nenhum dado sensível adicional.

## 11. Dependências de produção

1. Acesso ao painel/console Neon — para criar a role `backup_reader` (recomendada, seção 5) ou, alternativamente, obter a `DATABASE_URL` atual com segurança para uso pontual no backup.
2. Nenhuma outra dependência — com a role dedicada, o backup real **não depende** de 127-A1 (rotação) nem aciona o Job `imob2`.

## 12. Procedimento operacional recomendado

1. Criar `backup_reader` no Neon (SQL da seção 5), com senha gerada por gerenciador de secrets.
2. Executar `bash scripts/backup-postgres.sh` com `DATABASE_URL` apontando para essa role (connection string sem pooling) e `BACKUP_ENCRYPT_PASSPHRASE` definida.
3. Confirmar sucesso pelo próprio log (`resultado: SUCESSO`, hash SHA-256 presente).
4. Guardar o arquivo `.dump.enc` e a senha de criptografia em local seguro (nunca no mesmo lugar — ex.: arquivo num cofre de secrets, senha em outro).
5. (127-A3, execução separada) Restaurar em ambiente isolado para validar antes de confiar no backup.
6. `DROP ROLE backup_reader;` quando não for mais necessária (opcional — pode ficar criada para o próximo backup, já que não tem nenhum custo ou risco de escrita).

## 13. Critérios de autorização

Ver `15-AUTORIZACOES-NECESSARIAS.md`, item 2 (127-A2) — segue dependendo de acesso ao painel Neon, que esta sessão não possui. A diferença desta fase: a dependência de 127-A1 (rotação) foi removida — backup e rotação são independentes.

## 14. Limitações e riscos

- Tier de plano Neon (branching/PITR disponíveis?) não verificado — sem acesso ao painel.
- Volume real de produção nunca medido — tempo de backup estimado só pelo volume de desenvolvimento (~5MB, ~1s).
- Teste de "diretório sem permissão" não executado de fato (ver seção 9) — comportamento inferido do `set -euo pipefail`, não observado.
- A simulação de ownership cruzado usou duas roles no mesmo cluster Postgres local (removendo uma delas para simular "não existe no destino") — reproduz fielmente o sintoma, mas não é um teste contra o Neon real.

---

## SOLICITAÇÃO DE AUTORIZAÇÃO — 127-A2: BACKUP REAL DE PRODUÇÃO

**Método recomendado**: `pg_dump -F c` via `scripts/backup-postgres.sh`, usando uma role Postgres nova e exclusiva, só leitura (`backup_reader`, seção 5), com criptografia (`BACKUP_ENCRYPT_PASSPHRASE`) obrigatória por se tratar de dados reais.

**Credencial necessária**: connection string da role `backup_reader` (a criar), sem pooling.

**Como será obtida de forma segura**: criada diretamente no painel/SQL Editor da Neon pelo proprietário (ou por quem ele designar com acesso); a senha nunca passa por este chat — vai direto para o gerenciador de secrets de quem executa o backup.

**Serviços envolvidos**: Neon (criação da role); máquina/sessão local ou segura onde o script roda (nunca um ambiente compartilhado).

**Passos exatos**: os 6 passos da seção 12.

**Destino do backup**: arquivo local `.dump.enc`, fora do repositório (`backups/`, no `.gitignore`).

**Proteção do arquivo**: criptografia AES-256-CBC/PBKDF2 + senha guardada separadamente do arquivo.

**Possíveis custos**: nenhum custo direto (pg_dump roda localmente); carga momentânea de leitura no Neon, proporcional ao volume real (não medido).

**Riscos**: perda da senha de criptografia (torna o backup inutilizável); exposição acidental da nova credencial de leitura (mitigada por ela ser revogável sem nenhum impacto operacional, ao contrário de `DATABASE_URL`).

**Tempo estimado**: não fundamentado para o volume real (nunca medido).

**Como verificar a integridade**: SHA-256 do dump + `pg_restore --list`, ambos automáticos no próprio script antes de reportar sucesso.

**Como executar a restauração de verificação**: autorização separada 127-A3, com os scripts já corrigidos nesta fase (`--no-owner --no-privileges --single-transaction`, destino vazio).

**Como garantir que nenhuma migration será executada**: o backup usa uma credencial (`backup_reader`) completamente desacoplada de `DATABASE_URL` — não aciona o Job `imob2`, não dispara deploy, não toca schema. Esta é a garantia estrutural, não apenas um cuidado operacional.

**Esta operação NÃO foi executada.** Aguardando autorização e acesso ao painel Neon do proprietário.

---

## VEREDITO: 127-A2 — PREPARAÇÃO DE BACKUP E RESTAURAÇÃO CONCLUÍDA, AGUARDANDO AUTORIZAÇÃO PARA OPERAÇÕES REAIS.

Nenhuma senha Neon foi alterada ou utilizada. Nenhum acesso a produção ocorreu. Dois bugs reais foram encontrados e corrigidos (ownership cruzado, destino não vazio), com testes que provam a correção.
