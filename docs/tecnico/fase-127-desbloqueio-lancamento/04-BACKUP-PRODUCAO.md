# 04 — Backup real de produção (preparado, não executado)

## Correção real aplicada nesta fase

`scripts/backup-postgres.sh` ganhou **criptografia opcional** (AES-256-CBC com PBKDF2, via `openssl`, gatilhada por `BACKUP_ENCRYPT_PASSPHRASE`) — gap real identificado ao revisar o script para esta fase: um backup de produção contém dados pessoais reais (nome/e-mail/telefone de clientes e corretores) e o arquivo `.dump` não tinha nenhuma proteção em repouso. A criptografia é opcional (backups locais/de teste continuam funcionando sem ela) mas fortemente recomendada — e **obrigatória**, por recomendação desta fase, para qualquer backup real de produção. Quando habilitada, o dump sem criptografia é removido do disco imediatamente após a cifragem ser confirmada.

## Teste real desta correção (ambiente isolado)

Executado contra o Postgres local: `BACKUP_ENCRYPT_PASSPHRASE=<senha de teste> bash scripts/backup-postgres.sh` → dump de 5.392.768 bytes, criptografado com sucesso (`backup-....dump.enc`), arquivo sem criptografia removido, hash SHA-256 do dump original registrado no log. Restauração com a senha correta: sucesso completo (53/53 tabelas). Restauração com senha errada: recusada corretamente, com mensagem clara (`bad decrypt`), nenhum dado exposto.

## Verificações (reconfirmadas, scripts inalterados além da criptografia)

| Item | Estado |
|---|---|
| Compatibilidade com Neon | O mecanismo (`pg_dump`/`pg_restore -F c`) é padrão PostgreSQL, funciona com qualquer connection string, incluindo Neon |
| Integridade | `pg_restore --list` antes de aceitar o dump como válido |
| Checksums | SHA-256, calculado sobre o dump **antes** da criptografia (permite verificar integridade do conteúdo independente da senha de cifragem) |
| Proteção de segredos | Connection string sempre redigida nos logs |
| Tratamento de falhas | Falha de `pg_dump`, de integridade, ou de criptografia — cada uma registrada no log JSONL com resultado específico, nunca um "sucesso" falso |
| Armazenamento seguro | `backups/` no `.gitignore`, nunca commitado |
| Criptografia | **Nova nesta fase** — opcional, recomendada para produção |
| Permissões de acesso | Fora do alcance do script (depende de quem tem acesso ao disco/sessão onde ele roda) — recomendação: rodar numa máquina/sessão com acesso controlado, nunca um ambiente compartilhado |
| Política de retenção | **Não implementada automaticamente** — o script nunca apaga backups antigos; decisão de quanto tempo manter é operacional/de custo, não técnica, e não foi tomada |
| Procedimento de restauração | Ver `05-RESTAURACAO-ISOLADA.md` |

---

## AUTORIZAÇÃO OPERACIONAL 127-A2 — BACKUP REAL DE PRODUÇÃO

**Origem**: banco de produção na Neon (connection string sem pooling). **Atualização (127-A2)**: não precisa esperar a rotação (127-A1) — `pg_dump` só exige `SELECT`, nunca ownership, então o backup pode (e deve) usar uma credencial de leitura dedicada, independente da credencial da aplicação. Ver `20-PREPARACAO-BACKUP-127-A2.md`, seção 5, para a recomendação completa.

**Destino**: arquivo local `backups/backup-<timestamp>.dump.enc`, numa máquina/sessão com acesso controlado — nunca um ambiente compartilhado ou público.

**Procedimento**:
```
BACKUP_CONFIRM=yes \
BACKUP_ENCRYPT_PASSPHRASE=<senha forte, gerenciada por secret manager> \
DATABASE_URL=<connection string de produção, sem pooling, exportada na sessão> \
bash scripts/backup-postgres.sh
```

**Custos potenciais**: nenhum custo direto do mecanismo (pg_dump roda localmente); custo indireto possível é carga momentânea de leitura no banco de produção durante o dump (proporcional ao volume de dados — hoje pequeno, estágio pré-comercial).

**Tempo estimado**: não fundamentado para o volume real de produção (nunca medido contra ela) — o teste local (volume de desenvolvimento, ~5MB) levou ~1 segundo; o volume real de produção não foi medido nesta sessão.

**Riscos**: exposição acidental da connection string (mitigado pela redação em log); perda da senha de criptografia (torna o backup inutilizável — a senha precisa ser guardada com o mesmo rigor da própria credencial do banco).

**Verificações**: hash SHA-256 do dump e `pg_restore --list` (ambos já executados automaticamente pelo script antes de reportar sucesso).

**Responsável**: proprietário ou quem ele designar com acesso à credencial de produção rotacionada.

**Evidência esperada**: tamanho do arquivo, hash SHA-256, confirmação de `pg_restore --list` bem-sucedida, registro no `backups/backup-log.jsonl`.

**Esta operação NÃO foi executada.** Não depende da rotação de credencial (127-A1) — pode (e deve) ocorrer antes dela, com uma credencial de leitura dedicada (ver `20-PREPARACAO-BACKUP-127-A2.md`). Continua dependendo de autorização e acesso ao painel Neon, que esta sessão não possui.
