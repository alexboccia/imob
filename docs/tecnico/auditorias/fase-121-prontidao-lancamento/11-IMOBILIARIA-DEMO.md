# 11 — Imobiliária Demo (avaliação de viabilidade — NÃO criada nesta fase)

## Infraestrutura já existente

`prisma/seed-demo.ts` (417 linhas) já cria uma organização fictícia local ("Imobiliária Horizonte — Demonstração"), plano PREMIUM, 12 imóveis, 15 clientes, 3 corretores + 1 admin, 8 negociações cobrindo todos os estágios do pipeline, pagamentos de comissão parciais, atividades agendadas. Idempotente (upsert por slug fixo).

Guardas de segurança já implementadas: exige `DEMO_SEED_CONFIRM="seed-demo-local-only"` explícito; classifica o destino pela própria `DATABASE_URL` (recusa rodar contra algo que não pareça local, a menos que uma segunda flag explícita seja setada — "dúvida = não roda"); fotos são SVG placeholder gerado localmente, nunca upload real para R2.

## A arquitetura está preparada?

**Isolamento multi-tenant**: sim, sem mudança nenhuma — a extensão de tenant-scoping (`TENANT_SCOPED_MODELS`) trataria uma organização demo como qualquer outra, com o mesmo isolamento já provado e testado extensivamente (ver `02-SEGURANCA-MULTITENANT.md`).

**Lacunas reais que faltam para uma demo persistente em produção**:

1. **Não existe campo `isDemo`** em `Organization` nem em nenhum outro model — confirmado por ausência total no schema. Sem isso, não há como marcar a organização para exclusão de métricas comerciais, relatórios de Super Admin, ou lógica condicional futura.
2. **Não existe flag de "desativar envio de e-mail por organização"**. `src/lib/email.ts` sempre tenta enviar via Resend quando configurado — não há `organization.emailDisabled` ou equivalente. O script `seed-demo.ts` atual evita isso gravando direto no Prisma, contornando as Server Actions de convite — técnica válida para um script de seed, mas não uma garantia arquitetural reutilizável se a demo for criada por outro meio (ex. um botão futuro dentro do produto).
3. Sem `isDemo`, a organização demo apareceria misturada com organizações reais em `/platform/organizations` e em qualquer relatório agregado futuro.

## Riscos identificados

- Vazamento de dados entre a demo e tenants reais: **risco baixo** — isolamento já comprovado.
- Disparo de e-mails reais para contatos fictícios: **risco real** se a demo for criada por qualquer caminho que não seja o script de seed manual atual (que contorna deliberadamente o envio).
- Poluição de métricas/relatórios comerciais: **risco real** sem o campo `isDemo`.

## Pré-requisitos antes de criar a Imobiliária Demo em produção

1. Adicionar `Organization.isDemo Boolean @default(false)` — migration aditiva, segura.
2. Em `src/lib/email.ts`, checar esse flag e retornar `enviado: false` sem chamar a API do Resend quando `isDemo === true` — mesmo padrão fail-soft já usado para e-mail de contato.
3. Filtrar `isDemo: true` por padrão nas listagens de `/platform/organizations` (com toggle "mostrar demos").
4. Gerar a organização via script/action adaptada que seta `isDemo: true` na criação — nunca pelo fluxo de self-service público.
5. Garantir que o slug da demo nunca colida com slugs reservados nem seja exposto em `/cadastro`.

## Estratégia proposta (não implementada)

Seguir exatamente os 5 pré-requisitos acima, nesta ordem, antes de considerar a Imobiliária Demo pronta para existir como tenant real persistente em produção. **Esta auditoria não criou a Imobiliária Demo**, conforme restrição explícita do briefing.
