# 02 — Credenciais Neon (auditoria de referências, sem uso da credencial exposta)

## Conexões utilizadas pelo Prisma

`prisma/schema.prisma` — datasource único, `provider = "postgresql"`, URL resolvida de `DATABASE_URL` (`prisma.config.ts:url: process.env["DATABASE_URL"]`). **Nenhum `DIRECT_URL`/`directUrl` é usado neste projeto** — confirmado por `grep` em todo `prisma/` e `src/`: uma única connection string para tudo (migrations, runtime, scripts).

## Variáveis envolvidas

| Variável | Onde é usada |
|---|---|
| `DATABASE_URL` | Runtime da aplicação (`src/lib/prisma.ts`), todos os scripts que tocam o banco, o Job de pre-deploy (`scripts/migrate-deploy.ts`) |

Nenhuma segunda variável de conexão (`DIRECT_URL`, `SHADOW_DATABASE_URL`) é usada por este projeto.

## Scripts e ferramentas com conexão direta ao banco

| Script | Propósito | Toca produção hoje? |
|---|---|---|
| `scripts/migrate-deploy.ts` | Aplica migrations (Job de pre-deploy real) | **Sim**, a cada deploy |
| `scripts/backup-postgres.sh` | Backup lógico | Não (só testado localmente até agora) |
| `scripts/restore-postgres-test.sh` | Restauração de teste | Não (recusa qualquer destino que pareça produção) |
| `scripts/health-check-deep.ts` | Diagnóstico profundo (banco + R2 + Resend) | Pode, se apontado para produção com credencial real |
| `scripts/bootstrap-starter-p9.ts` | Bootstrap one-time do plano STARTER | Só se executado manualmente contra produção (nunca foi) |
| `scripts/reconciliar-planos-p9.ts` | Reconciliação one-time de planos | Idem |
| `scripts/seed-platform-operator.ts` | Cria operador de plataforma | Idem |
| `scripts/reset-platform-operator-password.ts` | Reset de senha de operador | Idem |
| `prisma/seed.ts`/`seed-demo.ts`/`seed-e2e.ts` | Seeds de desenvolvimento/demo/E2E | Nunca contra produção (guardas explícitas — `DEMO_SEED_ALLOW_REMOTE`, nomes de banco terminando em `_test`) |
| `/api/admin/diagnostics` (rota da aplicação) | Diagnóstico protegido em runtime | Sim, implicitamente, via `DATABASE_URL` da própria instância em produção |

## Dependências da rotação

1. Nova credencial criada no painel Neon, **sem apagar a antiga ainda**.
2. `DATABASE_URL` atualizada na DigitalOcean (App + Job `imob2`, que usa a mesma referência de variável).
3. Validação via `/api/admin/diagnostics` com a credencial nova.
4. Só depois: revogar a credencial antiga no painel Neon.

## Ausência de credenciais hardcoded — reconfirmado

Nenhuma ocorrência de padrão de connection string real em nenhum arquivo versionado — confirmado novamente nesta fase.

## Nenhuma credencial foi usada, impressa ou exibida

Confirmado — nenhum valor de segredo aparece neste ou em qualquer outro documento desta fase.
