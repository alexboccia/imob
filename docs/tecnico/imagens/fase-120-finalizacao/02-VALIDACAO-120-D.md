# 02 — Validação da Etapa 120-D (outbox de limpeza)

## Status: CONCLUÍDO E TESTADO LOCALMENTE (não publicado — depende de backup/credencial real confirmados)

## Checklist pedido pelo briefing, item por item

| Item | Status | Evidência |
|---|---|---|
| `PlatformStorageCleanupTask` (schema) | ✅ Concluído e testado | `prisma/schema.prisma` — 2 enums + 1 tabela, revisado em `docs/tecnico/banco/fase-120-backup-neon/06-AUDITORIA-MIGRATION-120-D.md` |
| Migration aditiva | ✅ Concluído e testado | Reaplicada do zero contra banco vazio nesta fase (`npx prisma migrate deploy` contra `imoveis_migracao_limpa_120d`) — 76/76 migrations aplicadas sem erro, tabela com a estrutura exata esperada |
| Persistência da intenção de limpeza | ✅ Concluído e testado | Criação da tarefa dentro da MESMA transação da exclusão — **regressão real encontrada e corrigida nesta fase** (ver `01-CORRECOES-REALIZADAS.md` item 1) |
| Captura de prefixos antes da exclusão | ✅ Concluído e testado | `prefix: `${organizationId}/`` capturado antes de qualquer `deleteMany` |
| Retenção de 30 dias | ✅ Concluído e testado | `garantirElegibilidade()`, testado em 2 cenários (antes/depois do prazo) |
| Processamento manual pelo Super Admin | ✅ Concluído e testado | `requirePlatformOperator()` + `temPapelPlataforma(PAPEIS_PLATAFORMA_TUDO)`, testado com papel insuficiente recusado |
| Idempotência | ✅ Concluído e testado | Relistagem do prefixo a cada processamento — reprocessar não duplica nem falha |
| Retentativas | ✅ Concluído e testado | Tarefa `FALHOU` pode ser reprocessada com sucesso (teste existente) |
| Tratamento de concorrência | ✅ Concluído e testado | `updateMany` atômico com `status` no `WHERE` — duas chamadas simultâneas nunca processam a mesma tarefa em paralelo |
| **Recuperação de falhas** | ✅ **Corrigido nesta fase** | Gap real encontrado e corrigido (ver `01-CORRECOES-REALIZADAS.md` item 2) — tarefa travada por mais de 10 minutos agora pode ser retomada |
| Isolamento multi-tenant | ✅ Concluído e testado | `idempotencyKey` único por organização; processamento sempre restrito ao `prefix` daquela tarefa |
| Auditoria operacional | ✅ Concluído e testado | `logPlatformActivity` com ação `STORAGE_CLEANUP_TASK_PROCESSED`, visível em `/platform/audit` |

## Testes executados nesta fase (reais, não apenas citados)

```
npm run test
```
`tests/integration/storage-cleanup.test.ts`: **10/10 testes aprovados** (9 pré-existentes + 1 novo de recuperação de falha).

## Migration — teste isolado adicional desta fase

Executado contra um banco completamente vazio (não apenas um já migrado de fases anteriores):

```
DATABASE_URL="postgresql://imoveis:imoveis@localhost:5432/imoveis_migracao_limpa_120d" npx prisma migrate deploy
```

Resultado: as 76 migrations (incluindo `20261013011821_add_platform_storage_cleanup_task`) aplicadas em sequência, sem erro, do zero absoluto. `\d platform_storage_cleanup_tasks` confirmou todas as colunas, índices e a chave primária exatamente como desenhado. Banco de teste removido ao final.

## O que ainda bloqueia a publicação em produção

**Nada do lado da engenharia.** O bloqueio é exclusivamente a pendência já registrada em `docs/tecnico/banco/fase-120-backup-neon/10-PENDENCIAS-E-BLOQUEIOS.md`: confirmação da conta Neon real, rotação da credencial exposta, e um backup/restore real de produção comprovado — nenhum desses depende de mais código, só de acesso administrativo que esta sessão não tem (e que o proprietário decidiu adiar para a etapa final de lançamento, conforme instrução desta fase).
