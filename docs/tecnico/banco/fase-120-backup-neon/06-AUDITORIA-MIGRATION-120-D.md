# 06 — Auditoria da migration pendente (120-D)

## Migration auditada

`prisma/migrations/20261013011821_add_platform_storage_cleanup_task/migration.sql` — reconfirmada por releitura completa nesta fase.

```sql
CREATE TYPE "PlatformStorageCleanupTaskType" AS ENUM ('ORGANIZATION_DELETED');
CREATE TYPE "PlatformStorageCleanupTaskStatus" AS ENUM ('PENDENTE', 'EM_PROCESSAMENTO', 'CONCLUIDA', 'FALHOU');
CREATE TABLE "platform_storage_cleanup_tasks" ( ... );
CREATE UNIQUE INDEX "platform_storage_cleanup_tasks_idempotencyKey_key" ...;
CREATE INDEX "platform_storage_cleanup_tasks_status_eligibleAt_idx" ...;
CREATE INDEX "platform_storage_cleanup_tasks_organizationId_idx" ...;
```

## Confirmações

- **Exclusivamente aditiva**: confirmado — 2 `CREATE TYPE`, 1 `CREATE TABLE`, 3 `CREATE INDEX`. **Nenhum `ALTER TABLE`, `DROP`, `RENAME` ou qualquer operação sobre tabela já existente.**
- **Compatibilidade com PostgreSQL**: sintaxe padrão, sem extensão proprietária — compatível com qualquer PostgreSQL 14+ (Neon suporta 14-17, documentado pelo fornecedor).
- **Ausência de exclusão de tabelas/colunas**: confirmado.
- **Ausência de perda de dados**: confirmado — não há nenhuma tabela existente tocada, logo não há como perder dado existente.
- **Índices**: 3 criados, todos sobre a tabela nova — `idempotencyKey` único (impede duplicidade de tarefa por organização), `(status, eligibleAt)` composto (consulta eficiente de "tarefas elegíveis pendentes"), `organizationId` (consulta por organização).
- **Constraints**: só a `PRIMARY KEY` da própria tabela nova. **Sem foreign key** para `organizations` — decisão deliberada (ver comentário no schema): a tabela precisa sobreviver à exclusão da organização que ela mesma documenta; uma FK de verdade impediria isso.
- **Compatibilidade com versão anterior da aplicação**: total — uma versão da aplicação que não conhece esta tabela simplesmente nunca a consulta; a tabela existir no banco não afeta nada do código antigo.
- **Compatibilidade com versão posterior**: a versão nova (120-D, ainda não publicada) depende desta tabela existir — por isso a migration precisa ser aplicada ANTES ou junto com o deploy do código que a usa (mesma ordem já garantida pelo pipeline existente: Job de pre-deploy roda antes do serviço novo receber tráfego).
- **Estratégia de rollback**: `DROP TABLE "platform_storage_cleanup_tasks"; DROP TYPE "PlatformStorageCleanupTaskStatus"; DROP TYPE "PlatformStorageCleanupTaskType";` — seguro, porque nenhum dado existente depende disso.

## Teste isolado — executado nesta fase

A migration já estava aplicada ao banco local de desenvolvimento (de uma fase anterior) e foi incluída, sem nenhuma ação extra, no teste de restauração completo (`05-TESTE-DE-RESTAURACAO.md`) — confirmando que a tabela `platform_storage_cleanup_tasks` sobrevive a um ciclo de backup/restore (contada corretamente nas 53 tabelas, schema reconhecido como compatível pelo `prisma migrate status`).

**Não testado nesta fase, porque não é necessário de novo**: a aplicação bem-sucedida da migration em si (já feita e confirmada em fase anterior, `docs/tecnico/imagens/fase-120-implementacao/04-ALTERACOES-120-D.md`) e os 9 testes de integração da outbox (já passando, mesma fase anterior) — não foram reexecutados aqui porque este documento foca especificamente na dimensão de backup/restore, não na funcionalidade em si (já coberta em outro lugar).

## Conclusão

A migration em si **não é o problema** — é tecnicamente segura, pequena, aditiva e já comprovadamente compatível com um ciclo de backup/restore. O bloqueio registrado na Fase 120 (publicação parcial) nunca foi sobre o CONTEÚDO da migration — foi sobre a AUSÊNCIA de confirmação de um mecanismo de recuperação de produção, independentemente de qual migration está sendo aplicada. Ver `10-PENDENCIAS-E-BLOQUEIOS.md` para a decisão final sobre se isso já é suficiente para desbloquear a publicação.
