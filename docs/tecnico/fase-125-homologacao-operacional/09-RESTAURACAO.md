# 09 — Restauração

## Procedimento validado em banco isolado (execução real nesta fase)

Usando o dump real gerado em `08-BACKUP-NEON.md` e `scripts/restore-postgres-test.sh` (via o mesmo shim de `pg_dump`/`pg_restore`/`psql`):

1. Banco de destino criado especificamente para o teste (`imoveis_f125_restoretest`), nunca reaproveitando um banco existente.
2. `RESTORE_CONFIRM="yes-i-am-sure" DUMP_FILE=<dump real> TARGET_DATABASE_URL=<destino isolado> SOURCE_DATABASE_URL=<origem>` → restauração completa, **todas as foreign keys recriadas sem erro** (saída verbosa confirmando cada constraint).
3. Comparação automática do próprio script: **"OK: 53 tabelas em ambos (origem e destino)."**

## Verificações adicionais (manuais, pedidas pelo script e pelo briefing)

| Verificação | Origem | Restaurado | Resultado |
|---|---:|---:|---|
| `organizations` | 28 | 28 | ✅ Idêntico |
| `properties` | 151 | 151 | ✅ Idêntico |
| `platform_storage_cleanup_tasks` | 0 | 0 | ✅ Idêntico |
| `npx prisma migrate status` contra o restaurado | — | "Database schema is up to date!" | ✅ Prisma reconhece o schema |

## Estrutura, constraints, índices

Confirmados implicitamente pela recriação sem erro de todas as FKs durante o `pg_restore` (saída real capturada, dezenas de `creating FK CONSTRAINT` sem nenhuma falha) e pela contagem de tabelas idêntica.

## Checklist para restauração futura de um backup REAL (não executado)

1. Confirmar que é um cenário real de incidente, não um teste (`docs/operations/incident-response.md`).
2. Criar a branch/banco de destino **isolado**, nunca sobre a branch `main` da Neon.
3. `RESTORE_CONFIRM="yes-i-am-sure" DUMP_FILE=<dump real> TARGET_DATABASE_URL=<isolado>` — o script já recusa qualquer destino que pareça produção sem `RESTORE_ALLOW_REMOTE` explícito.
4. Validar contagens de tabela/linha (mesma comparação automática já testada).
5. `npx prisma migrate status` no banco restaurado.
6. Só promover para produção (trocar `DATABASE_URL` real) depois de validar — nunca como parte do teste.

## Limpeza

Banco de teste (`imoveis_f125_restoretest`) removido ao final (`DROP DATABASE`). Nenhum arquivo de dump foi deixado no disco ou no repositório.

## Nenhuma restauração sobre produção

Confirmado — toda a validação foi em banco local descartável.
