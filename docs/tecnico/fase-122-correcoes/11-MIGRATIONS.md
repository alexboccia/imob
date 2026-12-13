# 11 — Migrations

## Migration criada nesta fase

`prisma/migrations/20261013175310_add_organization_default_commission_percent/migration.sql`:

```sql
-- AlterTable
ALTER TABLE "organization_settings" ADD COLUMN     "defaultCommissionPercent" DECIMAL(5,2);
```

Puramente aditiva: uma coluna nova, nullable, sem valor default diferente de `NULL`, sem alterar nenhuma coluna existente, sem índice, sem constraint nova além do tipo. Nenhuma linha existente de `organization_settings` é reinterpretada — toda organização hoje simplesmente não tem percentual padrão configurado (`NULL`), que é o comportamento correto e já esperado (nenhuma regra de comissão existia antes).

## Validação feita (não só leitura do SQL gerado)

1. **Banco isolado do zero**: criado um banco Postgres descartável novo (`imoveis_fase122_migcheck`), rodado `prisma migrate deploy` contra ele — as 78 migrations (as 77 anteriores + esta) aplicaram sem erro, do zero.
2. **Seed completo contra o mesmo banco**: rodado `prisma/seed.ts` (já refatorado para usar `src/lib/plan-catalog.ts`) contra um segundo banco descartável — confirmou que a nova migration (e a migration não publicada da Fase 120, `20261013011821_add_platform_storage_cleanup_task`) convivem sem conflito, e que o catálogo de módulos/planos sai exatamente como o esperado (ver `05-PLANOS-COMERCIAIS.md`).
3. **Banco de teste real (`imoveis_test`)**: a migration foi aplicada via o próprio `pretest` da suíte (`npm run test` roda `tsx scripts/prepare-test-db.ts` antes de cada execução), confirmando que a suíte inteira continua passando com o schema novo.
4. **Ambos os bancos descartáveis de verificação foram removidos** ao final (`DROP DATABASE`) — nenhum resíduo deixado.

## Integridade referencial

Nenhuma FK nova, nenhuma constraint que pudesse falhar contra dados existentes — a coluna é opcional desde o primeiro dia.

## Rollback

Segue a mesma tabela de decisão já documentada em `docs/operations/rollback-runbook.md`: esta é uma migration **aditiva**, logo um rollback de código (reverter o commit) é seguro mesmo que a migration já tenha sido aplicada em produção — a coluna nova simplesmente fica sem uso, sem quebrar nenhuma query antiga.

## Migration da Fase 120 — não tocada

`20261013011821_add_platform_storage_cleanup_task` permanece exatamente como estava: não commitada, não aplicada em produção, preservada integralmente nesta fase (confirmado por `git status` ao final — ver `13-REGRESSOES-CORRIGIDAS.md` e o relatório final).

## Nenhuma migration foi aplicada em produção nesta fase

Toda validação acima foi feita exclusivamente contra bancos Postgres locais descartáveis ou o banco de teste (`imoveis_test`) — nunca contra Neon/produção, conforme a restrição explícita do briefing.
