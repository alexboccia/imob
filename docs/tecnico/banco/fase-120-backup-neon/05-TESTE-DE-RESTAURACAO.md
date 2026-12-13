# 05 — Teste de restauração (executado, ambiente 100% local/isolado)

## Ambientes — confirmados antes de qualquer operação

- **Origem**: banco de desenvolvimento local `imoveis`, PostgreSQL 16.14, container Docker `projeto-imoveis-db-1` — nunca produção.
- **Destino**: banco descartável criado especificamente para este teste (`imoveis_restore_fase120_backup_neon`, depois `imoveis_restore_script_test`), no mesmo container local — nunca produção, nunca usado pela aplicação.
- Confirmado antes de executar: o destino é novo, vazio, descartável, e não é a `DATABASE_URL` que a aplicação usa.
- Nenhuma credencial de produção foi usada — tudo rodou com as credenciais fixas do Postgres local de desenvolvimento (`imoveis`/`imoveis`, já públicas em `docker-compose.yml`, nunca um segredo real).
- Nenhuma integração externa ativa durante o teste (sem R2, sem Resend, sem Upstash envolvidos — é só Postgres).
- Nenhum e-mail ou ação real foi disparada (operação puramente de banco de dados).

## Por que o teste não pôde ser contra a produção real

Sem `DATABASE_URL`/credencial de produção disponível nesta sessão (nunca deveria estar, e não está — confirmado), não há como testar backup/restore CONTRA os dados reais de produção. O que esta fase comprova é que **o mecanismo (pg_dump → pg_restore → integridade) funciona corretamente**, usando dados reais de desenvolvimento local como amostra representativa (mesmo schema, mesmas migrations, dados com relações reais entre organizações/imóveis/pessoas/negociações).

## Execução real (dois ciclos completos)

### Ciclo 1 — via comandos diretos (prova de mecanismo)
1. `pg_dump -F c` do banco `imoveis` → arquivo de 189.810 bytes, concluído em ~1 segundo.
2. `pg_restore` em banco novo `imoveis_restore_fase120_backup_neon` → concluído em ~1 segundo, **sem nenhum erro ou warning**.
3. Verificações pós-restauração:

| Verificação | Origem | Restaurado | Resultado |
|---|---|---|---|
| Tabelas em `public` | 53 | 53 | ✅ Idêntico |
| Foreign keys | 91 | 91 | ✅ Idêntico |
| Índices | 131 | 131 | ✅ Idêntico |
| `organizations` | 2 | 2 | ✅ Idêntico |
| `properties` | 24 | 24 | ✅ Idêntico |
| `people` | 15 | 15 | ✅ Idêntico |
| `property_interests` | 8 | 8 | ✅ Idêntico |
| `organization_members` | 5 | 5 | ✅ Idêntico |
| `media` | 34 | 34 | ✅ Idêntico |
| Relação organização→imóveis (contagem por organização) | `imobiliaria-horizonte-demo`: 12, `boccia`: 12 | `imobiliaria-horizonte-demo`: 12, `boccia`: 12 | ✅ Idêntico — relações entre organizações e dados preservadas |
| `npx prisma migrate status` contra o banco restaurado | — | "76 migrations found... Database schema is up to date!" | ✅ Prisma conecta e reconhece o schema como compatível |

**Nota relevante**: o banco de origem já incluía a tabela `platform_storage_cleanup_tasks` (Etapa 120-D, aplicada só localmente) — o teste, portanto, também comprovou que essa tabela específica sobrevive a um ciclo completo de backup/restore sem problema.

### Ciclo 2 — via os scripts novos criados nesta fase (prova de que a ferramenta funciona, não só o comando manual)
1. `scripts/backup-postgres.sh` (com `BACKUP_CONFIRM=yes` e `DATABASE_URL` apontando pro Postgres local) → gerou `backups/backup-20261013T120356Z.dump`, mesmo tamanho (189.810 bytes).
2. `scripts/restore-postgres-test.sh` **testado nos 3 cenários de recusa antes do cenário de sucesso**:
   - Sem `RESTORE_CONFIRM` → recusado, saída 1.
   - Com `TARGET_DATABASE_URL` parecendo remoto/produção e sem `RESTORE_ALLOW_REMOTE` → recusado, saída 1, mensagem explícita.
   - Com todas as confirmações corretas e destino local descartável → restauração concluída, sem erro, `pg_restore` executado com saída verbosa confirmando criação de todas as FKs.

## Duração real medida

Dump: ~1 segundo. Restore: ~1 segundo. (Volume de dados pequeno — ordem de grandeza consistente com o estágio atual do produto, pré-lançamento comercial real.)

## Limpeza

Ambos os bancos descartáveis (`imoveis_restore_fase120_backup_neon`, `imoveis_restore_script_test`) foram removidos (`DROP DATABASE`) ao final de cada ciclo. Nenhum arquivo de dump foi deixado no disco nem no repositório.

## Conclusão

**O mecanismo de backup/restauração lógica está comprovadamente funcional**, de ponta a ponta, incluindo os scripts de segurança criados nesta fase. **O que NÃO está comprovado** é que este mesmo mecanismo já tenha sido executado contra a produção real — isso depende de credencial que esta sessão não tem e não deveria ter.
