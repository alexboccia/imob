# 13 — Imobiliária Demo

## O que foi preparado nesta fase (infraestrutura, não a organização real)

1. **`Organization.isDemo Boolean @default(false)`** — migration aditiva (`20261014031758_add_organization_is_demo`), validada em 3 cenários (`08-MIGRATIONS.md`). Nasce `false` para toda organização existente — nenhum backfill para `true`.
2. **Isolamento completo**: nenhuma mudança na guarda de tenant-scoping — uma organização demo é isolada pela MESMA extensão de qualquer outra, confirmado por desenho (nenhum mecanismo especial foi criado).
3. **Nenhum e-mail real para dados sintéticos**: `resolverRemetente` (`src/lib/email.ts`) recusa resolver remetente para qualquer organização com `isDemo: true` — os 3 tipos de e-mail organization-scoped (contato, convite de owner, convite de membro) nunca disparam de verdade. Os 2 tipos sem `organizationId` (recuperação de senha, cadastro de imobiliária) não se aplicam a uma demo por desenho (uma demo nunca passa pelo fluxo de self-service).
4. **Ocultação por padrão na listagem**: `/platform/organizations` filtra `isDemo: false` a menos que o filtro "Mostrar organizações demo" seja escolhido explicitamente.
5. **`prisma/seed-demo.ts` atualizado**: a organização que esse script cria/atualiza (`imobiliaria-horizonte-demo`) agora é marcada `isDemo: true` — tanto na criação quanto numa reexecução sobre uma organização criada antes deste campo existir.

## Requisitos do briefing — status

| Requisito | Status |
|---|---|
| Organização fictícia | Script `seed-demo.ts` já existe (criado na Fase 120), idempotente |
| Isolamento completo | ✅ Confirmado — mesma guarda de qualquer organização |
| Plano PREMIUM | ✅ Já no script (`prisma.plan.findUniqueOrThrow({where:{code:"PREMIUM"}})`) |
| Dados sintéticos | ✅ Já no script — 12 imóveis, 15 clientes, 3 corretores, 8 negociações |
| Nenhum dado pessoal real | ✅ Já no script — nomes/e-mails/telefones fictícios |
| Nenhuma interferência em outras organizações | ✅ Confirmado — isolamento de tenant padrão |
| **Nenhum e-mail real disparado** | ✅ **Novo nesta fase** — gate de `isDemo` em `resolverRemetente`, antes dependia só de o script gravar direto via Prisma (técnica de script, não garantia arquitetural) |
| **Ocultação administrativa por padrão** | ✅ **Novo nesta fase** |

## Testes

`tests/integration/organizacao-demo-email.test.ts` (3 testes, novo): organização comum envia e-mail normalmente; organização demo nunca envia, mesmo com `RESEND_API_KEY` configurada; `isDemo` nasce `false` por padrão. Verificação direta de banco confirmando o filtro de listagem (organização real visível por padrão, organização demo oculta por padrão, visível só com o filtro explícito).

## Não executado nesta fase

**A Imobiliária Demo NÃO foi criada em nenhum ambiente real** — nem localmente de forma persistente, nem em produção. `prisma/seed-demo.ts` continua exigindo `DEMO_SEED_CONFIRM="seed-demo-local-only"` e recusando qualquer `DATABASE_URL` que não pareça local, sem alteração dessa guarda.

## Próxima ação (quando autorizado)

Executar `npx tsx prisma/seed-demo.ts` (com a confirmação explícita) contra o ambiente de destino desejado, quando o proprietário autorizar — a infraestrutura de isolamento e segurança já está pronta para essa execução.
