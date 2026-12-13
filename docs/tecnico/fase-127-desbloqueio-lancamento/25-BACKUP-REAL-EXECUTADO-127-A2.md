# 25 — Primeiro backup real de produção: executado, criptografado, íntegro

**CONFIRMADO EM PRODUÇÃO.** Autorizado explicitamente pelo proprietário. Primeira operação real contra o banco de produção da Neon em toda a Fase 127.

## 1. Execução

| Campo | Valor |
|---|---|
| Data/hora (UTC) | 2026-10-15T01:09:32Z |
| Projeto Neon | `imob` |
| Branch | `production` |
| Banco | `neondb` |
| Endpoint | Direto, sem pooler (`ep-plain-dew-ay706q0u.c-5.us-east-2.aws.neon.tech`) |
| Role | `backup_reader` (privilégio mínimo, validado em `23-ACHADO-CRITICO-NEON-SUPERUSER.md`) |
| TLS | `sslmode=verify-full`, `sslrootcert=system` — TLS 1.3 |
| Ferramenta | `pg_dump (PostgreSQL) 16.14` (dentro do container `projeto-imoveis-db-1`, único ponto com `pg_dump` real e rede até a Neon) contra servidor `16.15` |
| Script | `scripts/backup-postgres.sh`, inalterado |

## 2. Impedimento técnico encontrado e corrigido durante a execução

A primeira tentativa de execução falhou na etapa de criptografia: **`openssl: command not found`** — a imagem base do container (`postgres:16`, Alpine Linux 3.24) não vem com `openssl` CLI instalado. O script reagiu exatamente como projetado: preservou o dump sem criptografia (nunca apagou silenciosamente) e sinalizou falha clara, sem reportar sucesso.

**Correção aplicada, local, não destrutiva**: `apk add --no-cache openssl` dentro do container (ambiente de desenvolvimento, não produção). O dump sem criptografia da primeira tentativa foi removido (nunca copiado para fora do container, nunca inspecionado além do necessário para confirmar sua remoção) e o backup foi **reexecutado do zero** — um segundo `pg_dump` real contra produção, de baixo custo dado o volume pequeno do banco (confirmado abaixo) e a natureza somente-leitura da operação.

## 3. Resultado

| Campo | Valor |
|---|---|
| Arquivo | `backups/backup-20261015T010932Z.dump.enc` |
| Tamanho (antes da criptografia) | 201.991 bytes (~197 KB) |
| Tamanho final (arquivo `.enc`) | 202.016 bytes |
| Criptografia | AES-256-CBC + PBKDF2, confirmada (`criptografado: true` no log) |
| SHA-256 (do dump, antes da criptografia) | `a33aed665165b5b7fe9830f16e82a4366dbc62bf309723b4a46bc45cce2de329` |
| Ambiente declarado no log | `producao-neon-imob-127A2` |
| Resultado no log | `SUCESSO` |

## 4. Verificação de integridade — dupla, independente

1. **Automática, dentro do próprio script**: `pg_restore --list` sobre o dump antes da criptografia, confirmado sem erro antes de o script aceitar o arquivo como válido.
2. **Independente, nesta documentação**: o arquivo `.enc` final foi copiado de volta para dentro do container, descriptografado com a mesma frase de criptografia (nunca vista por esta sessão, lida de um arquivo protegido fornecido pelo proprietário), e `pg_restore --list` reexecutado sobre o resultado — **429 entradas no índice do dump, 52 com `TABLE DATA`** (bate exatamente com as 52 tabelas reais do schema `public`, confirmadas em `20-PREPARACAO-BACKUP-127-A2.md`). O SHA-256 recalculado sobre o arquivo descriptografado **é idêntico** ao registrado no log original — confirma que o arquivo não foi corrompido em nenhuma cópia (container → host → container).

**O que isto NÃO comprova** (doutrina mantida desde o início da Fase 127): que os dados podem ser restaurados com sucesso num banco de destino real. Isso pertence à Fase 127-A3, com autorização própria.

## 5. Segurança

- Nenhuma credencial (connection string, senha da role, frase de criptografia) apareceu em nenhuma saída de comando, log, ou documento.
- `~/.pgpass` e `~/.backup_encrypt_passphrase` (arquivos do proprietário, fora do repositório, permissão `600`) foram copiados **temporariamente** para dentro do container só durante a execução, e removidos logo em seguida — confirmado por `ls`/`find` no container mostrando `/tmp` vazio de qualquer vestígio após a limpeza.
- `backups/backup-20261015T010932Z.dump.enc` e `backups/backup-log.jsonl`: permissão ajustada para `600` (só o dono), dentro de `backups/` (permissão `700`, fora do Git).
- Dois arquivos de teste de uma sessão de validação anterior (`seqdump2.dump`/`seqdump2.sql`, sem relação com produção) encontrados e removidos do container durante a limpeza final — não tinham dado real, mas não deveriam ter sobrado de qualquer forma.

## 6. Pendências

1. **A senha de criptografia (`~/.backup_encrypt_passphrase`) precisa ser copiada para um local seguro e duradouro** (gerenciador de secrets) pelo proprietário — sem ela, este backup não pode ser restaurado nunca. Esta sessão não guarda cópia nenhuma dela.
2. **Fase 127-A3** — restauração de verificação deste backup real, em ambiente isolado, com autorização separada.
3. **Rotação da credencial `neondb_owner`** — continua classificada P0, ainda não executada. Agora que existe um backup real recuperável (pendente só da verificação de restauração), a rotação pode ser planejada como próxima prioridade, conforme já registrado em `19-ESTABILIZACAO-PRE-ROTACAO.md`.
4. **Retenção** — decisão do proprietário, não técnica; recomendação registrada em `24-PREPARACAO-FINAL-BACKUP-127-A2.md` de mover o arquivo para fora da máquina de desenvolvimento.

---

## VEREDITO: 127-A2 — PRIMEIRO BACKUP REAL DE PRODUÇÃO EXECUTADO, CRIPTOGRAFADO E COM INTEGRIDADE VERIFICADA (DUPLA, INDEPENDENTE). RESTAURAÇÃO ISOLADA RESERVADA À FASE 127-A3.
