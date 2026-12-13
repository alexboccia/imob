# 13 — Imobiliária Demo

## Reconfirmação da infraestrutura preparada na Fase 126

| Item | Estado |
|---|---|
| `isDemo` | Campo presente no schema, migration aplicada e validada em 3 cenários (Fase 126) |
| Bloqueio de e-mails reais | `resolverRemetente` (`src/lib/email.ts`) recusa resolver remetente para `isDemo: true` — reconfirmado nesta fase, código inalterado |
| Isolamento multi-tenant | Mesma guarda de qualquer organização — nenhum mecanismo especial, confirmado por desenho |
| Seed | `prisma/seed-demo.ts` marca `isDemo: true` na criação e numa reexecução sobre organização pré-existente |
| Dados sintéticos | 12 imóveis, 15 clientes, 3 corretores, 8 negociações — todos fictícios |
| Ocultação administrativa | `/platform/organizations` filtra `isDemo: false` por padrão, com toggle explícito para revelar |
| Plano PREMIUM | Já atribuído pelo script (`prisma.plan.findUniqueOrThrow({where:{code:"PREMIUM"}})`) |

## Preparação da execução futura

Procedimento para quando autorizado:
```
DEMO_SEED_CONFIRM="seed-demo-local-only" npx tsx prisma/seed-demo.ts
```
Contra o ambiente de destino desejado — a guarda do próprio script recusa qualquer `DATABASE_URL` que não pareça local, a menos que `DEMO_SEED_ALLOW_REMOTE="yes-i-am-sure"` seja definido explicitamente (nunca contra produção sem essa confirmação adicional e deliberada).

## Nenhum dado pessoal real

Confirmado — todos os nomes/e-mails/telefones do script são fictícios, gerados para o propósito da demonstração.

## Nenhuma organização criada nesta fase

Confirmado — `prisma/seed-demo.ts` não foi executado contra nenhum ambiente persistente nesta fase (só a infraestrutura foi revisada, não executada).
