# 07 — Outbox e limpeza R2 (integração 120-C/D/E)

## Achado real desta fase

A homologação conjunta encontrou um bug de isolamento de teste genuíno entre `tests/integration/storage-cleanup.test.ts` (120-D) e `tests/integration/organization-delecao.test.ts` (122): ambos faziam `prismaPlatform.platformStorageCleanupTask.deleteMany({})` **sem filtro** no `afterEach`. Como `PlatformStorageCleanupTask` é uma tabela global (não tenant-scoped, por desenho) e `vitest.config.ts` roda arquivos em paralelo (`fileParallelism: true`) contra o mesmo banco de teste, o cleanup de um arquivo apagava a tarefa que o outro tinha acabado de criar — comprovado: a suíte combinada falhava (1 teste), cada arquivo isolado passava 100%. Corrigido escopando ambos os `deleteMany` por `organizationId` (ver `10-ESTABILIZACAO-E2E.md` e `11-REGRESSAO-COMPLETA.md` para a investigação completa). Depois da correção, 3 reexecuções consecutivas da combinação antes flaky passaram 100%.

## Verificações da integração 120-C + 120-D + 120-E

| Item | Resultado |
|---|---|
| Exclusão de organização | `organization-delecao.test.ts` (9 testes) — cascata completa, outbox criada antes de qualquer `deleteMany`, rollback total em falha intermediária |
| Criação de tarefas de limpeza | Confirmada — exatamente 1 tarefa `PENDENTE` por exclusão, com `prefix` e `eligibleAt` corretos |
| Retenção de 30 dias | `storage-cleanup.test.ts` — processamento bloqueado antes do prazo mesmo com confirmação correta |
| Processamento manual pelo Super Admin | Confirmado — exige papel + confirmação por slug exato |
| Recuperação após crash | Teste dedicado "tarefa travada em EM_PROCESSAMENTO há mais de 10 minutos pode ser retomada" (da Fase 120, revalidado) |
| Retentativas | Teste "tarefa FALHOU pode ser reprocessada com sucesso" |
| Idempotência | Teste "reprocessar uma tarefa já CONCLUIDA não é permitido" |
| Concorrência | Teste "tarefa já EM_PROCESSAMENTO não é roubada por outra chamada" |
| Inventário de órfãos | `legacy-e-orfaos.test.ts` (6 testes) — classificação por confiança, cruzamento com `Media` e `PropertyPresentationMaterial` (este último agora também tenant-scoped pela Fase 122, sem conflito — ver `04-SEGURANCA-MULTITENANT.md`) |
| Relatórios de armazenamento | `orphan-inventory.test.ts` (8 testes) — soma de bytes por confiança |
| Proteção de prefixos | `r2-media.test.ts`, `imovel-remocao-r2.test.ts` — nenhuma chave fora do prefixo da organização é aceita |
| Segurança multi-tenant | Ver `04-SEGURANCA-MULTITENANT.md` |

## Mocks e ambientes isolados — nenhuma operação real

Toda a validação usou o mock de `@aws-sdk/client-s3` já estabelecido na Fase 120 (`S3Client`/`ListObjectsV2Command`/`DeleteObjectsCommand` simulados em memória) — nenhuma chamada real ao Cloudflare R2 foi feita. Nenhuma exclusão real de organização, nenhuma limpeza real de storage.

## Veredito desta etapa

Outbox e limpeza R2 homologados em conjunto — um bug real de isolamento **entre testes** foi encontrado e corrigido; nenhum bug de **produto** foi encontrado na integração 120-C/D/E com o restante do sistema.
