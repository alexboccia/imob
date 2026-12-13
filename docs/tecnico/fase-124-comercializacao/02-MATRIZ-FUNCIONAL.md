# 02 — Matriz única de funcionalidades

## Fonte única consolidada na Fase 122

`src/lib/plan-catalog.ts` continua sendo a única fonte de verdade para módulos/limites/preço de catálogo (STARTER/BASICO/PRO/PREMIUM), consumida por `prisma/seed.ts` e `scripts/reconciliar-planos-p9.ts`. Nenhuma divergência nova foi introduzida nesta fase — confirmado por `grep` de todos os literais de módulo/limite no projeto.

## Backend vs. interface — auditoria de coerência

| Mecanismo | Onde vive | Aplicado no backend? |
|---|---:|---|
| Limite PROPERTIES/USERS/PHOTOS_PER_PROPERTY/CRM_CLIENTS | `src/lib/entitlements.ts` | **Sim** — `verificarLimite*` chamado nas Server Actions de criação, nunca só escondendo botão |
| Módulo `crm` | `hasModule()` | **Sim** — checado no Server Component de cada página (Clientes, Pipeline, Agenda, Analytics, Comissões, Novos Contatos) |
| Módulo `pipeline` | `hasModule()` | **Sim** — gate duplo com `crm`, corrigido na Fase 122 |
| Módulo `custom-domain`/`email-domain` | `hasModule()` | **Sim** — checado em `organizations/[id]/actions.ts` antes de permitir configurar domínio |
| Módulo `email` | `hasModule()` | **Sim** — checado em `[orgSlug]/actions.ts` |
| Módulos decorativos (10) | `PlanModule` (dado sem leitura) | **Não aplicável** — não há enforcement nenhum, nem de UI nem de backend, porque não há feature correspondente (exceto os 5 "funcionais sem diferenciação", que simplesmente não são restritos) |

**Nenhuma permissão comercial encontrada baseada exclusivamente em esconder elemento de interface** — todo gate real (`crm`, `pipeline`, domínios, e-mail) tem a checagem correspondente no Server Component/Server Action, nunca só no componente client.

## Menus e rotas — consistência confirmada

`src/app/app/layout.tsx` — cada item de navegação declara seu `modulo` (quando aplicável), e o componente de navegação (client) usa esse valor só para decidir o que RENDERIZAR, nunca para decidir o que AUTORIZAR — a autorização real sempre vem do Server Component da própria página de destino, que roda independente de como o usuário chegou lá (nav, URL direta, back button).

## Nenhuma verificação espalhada ou inconsistente encontrada

Todos os `hasModule()` do projeto passam por `src/lib/entitlements.ts` (uma função, um comportamento) — nenhuma reimplementação paralela de checagem de módulo foi encontrada em nenhum componente ou action.

## Conclusão

A matriz de planos/módulos/limites está consistente entre interface e backend para todos os mecanismos que de fato existem. A "inconsistência" aparente apontada pela Fase 121/122 (módulos decorativos) não é uma inconsistência técnica entre UI e backend — é a ausência completa de qualquer um dos dois para esses 10 módulos, já classificados em `01-INVENTARIO-MODULOS.md`.
