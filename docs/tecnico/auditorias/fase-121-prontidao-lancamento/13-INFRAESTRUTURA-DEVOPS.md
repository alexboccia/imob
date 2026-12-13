# 13 — Infraestrutura e DevOps

## CI/CD

`.github/workflows/ci.yml` — dispara em PR contra `main` e push direto. Dois jobs em paralelo: `verify` (tsc, lint, checagem de migration destrutiva, prepara banco+migrations, seed E2E mínimo, testes unitário+integração, build de produção) e `e2e-shard` (2 shards, Playwright contra `next start`, não `next dev`). Job agregador `e2e` consolida os shards sob um check estável para proteção de branch. Timeout rígido de 18min por job, calibrado após um incidente real de job pendurado >1h30 (documentado no próprio YAML).

## Deploy

**Não há `app.yaml` nem Dockerfile no repositório** — confirmado por busca recursiva. Comentários no código confirmam que a DigitalOcean faz build próprio a partir do source (App Platform com buildpack), e que a configuração de deploy vive só no painel, não no repositório (AUD-121-018, lacuna de rastreabilidade conhecida, não um erro).

## Migrations em produção

`scripts/migrate-deploy.ts`: wrapper fino rodando apenas `prisma migrate deploy` (nunca `dev`/`db push`/`reset`), nunca engole código de saída, nunca loga `DATABASE_URL`. Executado por um Job de pre-deploy da DigitalOcean antes de qualquer instância nova começar a servir tráfego — sem passo humano no deploy normal.

## Healthcheck

`/api/health` existe e é usado como readiness probe no contexto de teste (Playwright `webServer`). Não há evidência direta no repositório de healthcheck automatizado pós-deploy em produção (a configuração do App Platform não está versionada) — ponto a confirmar diretamente no painel da DigitalOcean.

## Observabilidade

Sentry configurado (`src/sentry.server.config.ts`, `edge.config.ts`, `instrumentation.ts`, `global-error.tsx`). `src/lib/logger.ts` — logging estruturado em JSON + envio seletivo a Sentry só em nível `error`, com allowlist explícita de tags, nunca o contexto livre inteiro (proteção deliberada contra vazar PII, com `sentry-scrub.ts` e teste dedicado). Não há Datadog nem equivalente.

## Rollback

Documentado extensivamente em `docs/operations/rollback-runbook.md`: rollback de código via `git revert`+push (não só o botão do painel, para manter `main` consistente com o deployment ativo). Tabela de decisão por tipo de migration (aditiva = seguro; rename/drop = não seguro só com rollback de código) — com um **teste real** feito em `git worktree` provando que uma migration de rename histórica quebra código antigo contra schema novo (não é suposição teórica). Opções para migration destrutiva em ordem de preferência: forward fix > rollback conjunto de código+dados (requer aprovação) > migration de compatibilidade reversa. Processo manual documentado com checklist, sem rollback automático.

## Variáveis de ambiente

`.env.example` (92 linhas) — segredos necessários: `DATABASE_URL`, `AUTH_SECRET`/`PLATFORM_AUTH_SECRET` (separados de propósito), R2 (5 variáveis), Resend (2), Upstash (2, fail-open sem elas), Sentry (6, fail-open sem DSN), multi-tenant/branding (7), domínios customizados (2, comentário confirma "ainda não existe domínio real configurado em produção"), seeds administrativos (não produção). **Nenhuma chave de gateway de pagamento** — reforça a ausência de billing confirmada em `10-ONBOARDING.md`.

## Pendências

1. Confirmar Upstash configurado em produção (AUD-121-007).
2. Testar domínio customizado real contra CNAME (AUD-121-011).
3. Considerar versionar/documentar a configuração do App Platform (AUD-121-018).
4. Confirmar healthcheck pós-deploy real no painel da DigitalOcean.
