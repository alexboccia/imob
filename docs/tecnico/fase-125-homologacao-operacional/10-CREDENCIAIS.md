# 10 — Credenciais e segredos

**Nenhum valor real de segredo aparece neste documento ou em qualquer outro arquivo do repositório.**

## 1. Inventário de credenciais (por `grep` de `process.env.*` em todo `src/`, `scripts/`, `prisma/`)

| Variável | Criticidade | Usada por |
|---|---|---|
| `DATABASE_URL` | Crítica | Prisma — toda a aplicação |
| `AUTH_SECRET` | Crítica | Auth.js (`/app`), lido por convenção, não `process.env` explícito |
| `PLATFORM_AUTH_SECRET` | Crítica | Auth.js (`/platform`) |
| `R2_ACCOUNT_ID`/`R2_ACCESS_KEY_ID`/`R2_SECRET_ACCESS_KEY`/`R2_BUCKET_NAME`/`R2_PUBLIC_URL` | Alta (upload/mídia) | Cloudflare R2 |
| `RESEND_API_KEY`/`RESEND_FROM_EMAIL` | Média (e-mail falha silenciosamente sem ela) | Resend |
| `UPSTASH_REDIS_REST_URL`/`_TOKEN` | Média (rate limiting fail-open sem ela) | Upstash |
| `NEXT_PUBLIC_SENTRY_DSN`/`_ENVIRONMENT`/`_RELEASE`, `SENTRY_ORG`/`_PROJECT`/`_AUTH_TOKEN` | Baixa (observabilidade) | Sentry |
| `PLATFORM_OPERATOR_EMAIL`/`_NOVA_SENHA` | Operacional (script de seed de operador) | Scripts administrativos |
| `SEED_ADMIN_EMAIL`/`_SENHA`, `SEED_PLATFORM_ADMIN_EMAIL`/`_SENHA` | Não produção | Seeds de desenvolvimento/E2E |
| `ORG_SLUG`/`PUBLIC_ORG_SLUG`/`ORG_NAME`, `NEXT_PUBLIC_*` | Configuração, não segredo | Resolução de tenant, branding |
| `CUSTOM_DOMAIN_CNAME_TARGET`, `PUBLIC_ORG_SUBDOMAIN_BASE` | Configuração | Domínios customizados (Fase P.10) |
| `DEMO_SEED_CONFIRM`/`DEMO_SEED_ALLOW_REMOTE` | Guarda de segurança, não segredo | `prisma/seed-demo.ts` |
| `PROPERTY_IMAGE_COMPRESSION_ENABLED`, `LEGACY_REPROCESS_ENABLED` | Feature flag, não segredo | Fases 120-B/E |

## 2. Variáveis necessárias — confirmadas contra `.env.example`

Todas as 14 famílias acima já estão documentadas em `.env.example` (26 linhas) — nenhuma variável nova foi introduzida pelas Fases 122-124 (comissão e billing não exigem nenhum segredo próprio).

## 3. Ausência de credenciais hardcoded

Confirmado por `grep` nesta fase em todo o código novo das Fases 122-124 (`src/lib/billing/`, `src/lib/plan-catalog.ts`, `src/lib/comissao-configuracao.ts`, `ComissaoConfiguracaoForm.tsx`, `comissao-actions.ts`): **zero ocorrências** de padrão de chave/senha/connection string real.

## 4. Inventário de credenciais por serviço

Ver tabela da seção 1 — cobre Neon (`DATABASE_URL`), Cloudflare R2, Resend, Upstash, Sentry, Auth.js.

## 5. Procedimento de rotação — já documentado e completo

`docs/operations/secrets-rotation.md` (pré-existente, revisado nesta fase, nenhuma alteração necessária): procedimento passo a passo para `AUTH_SECRET`, `DATABASE_URL` (Neon), R2, Resend — incluindo a ordem correta (criar novo → validar → revogar antigo, nunca o contrário) e os comandos de validação (`/api/admin/diagnostics`).

## 6. Plano de atualização dos ambientes

Já coberto por `secrets-rotation.md` — atualizar na DigitalOcean (App-Level Environment Variables, marcado "Encrypted"), redeploy, validar antes de revogar o valor antigo.

## 7. Testes pós-rotação

`secrets-rotation.md` já especifica: para `DATABASE_URL`, `/api/admin/diagnostics`; para R2, o mesmo endpoint (checa `HeadBucket` real) + upload de teste manual; para Resend, envio de contato de teste; para `AUTH_SECRET`, confirmar que uma sessão antiga desloga.

## Risco atual — exposição da credencial Neon

Confirmado (memória persistente desta sessão): a credencial de produção do Neon foi exposta em chat duas vezes (2026-09-16 e 2026-10-13). **Rotação continua pendente**, por decisão explícita do proprietário, para a etapa final de preparação do lançamento. **Este é um risco de segurança real e atual** — não resolvido nem mitigado por esta fase, apenas documentado com precisão.

## Nenhuma rotação foi executada

Confirmado — nenhuma credencial real foi acessada, impressa, ou alterada nesta fase.
