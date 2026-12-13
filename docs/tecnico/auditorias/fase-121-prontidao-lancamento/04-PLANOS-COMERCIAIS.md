# 04 — Planos comerciais

## Estrutura de dados real

`Plan` (code livre, não enum) → `PlanModule` (join com `Module`, `enabled: Boolean`) e `PlanLimit` (feature livre, `limit: Int?`, null = ilimitado). `OrganizationLimitOverride` tem prioridade absoluta sobre o plano quando a linha existe. Não existe "PlanModuleItem" — a modelagem real é só Plan→PlanModule→Module e Plan→PlanLimit.

## Configuração atual no código vs. proposta comercial — divergência real encontrada

Existem **dois conjuntos de valores "oficiais"** no próprio código: `prisma/seed.ts` (criação original) vs. `scripts/reconciliar-planos-p9.ts` (valores "V1 aprovados", script manual de execução única, sem evidência de execução confirmada em produção). Considerando os valores reconciliados como a configuração-alvo real:

| Item | Configuração atual (código) | Proposta em estudo | Situação | Recomendação |
|---|---|---|---|---|
| Preço BASICO | R$99 | R$99 | Igual | Nenhuma ação |
| Preço PRO | R$249 | R$199 | Proposta é redução de R$50 | Validar com comercial antes de aplicar |
| Preço PREMIUM | R$499 | R$349 | Proposta é redução de R$150 | Validar com comercial — divergência grande |
| Imóveis (B/P/Pr) | 50/250/1000 | 150/500/1500 | Proposta sempre maior | Viável tecnicamente, mas sem teto agregado de armazenamento hoje |
| Fotos/imóvel BASICO | 10 | 15 | Pequena divergência | Ajuste trivial via Platform Admin |
| Usuários (B/P/Pr) | 1/5/15 | 3/8/20 | BASICO atual (1) inviável para equipe pequena | Alinhar antes do lançamento |
| CRM_CLIENTS | 500/5000/ilimitado | 500/5000/ilimitado | Idêntico | Nenhuma ação |

Existe também um plano STARTER (trial, 14 dias, grátis) não mencionado na proposta — confirmar se deve continuar como trial de entrada.

## Enforcement: backend real vs. só UI

**Limites (PlanLimit) — todos os 4 limites editáveis (PROPERTIES, PHOTOS_PER_PROPERTY, USERS, CRM_CLIENTS) são verificados em Server Actions reais**, não apenas escondidos na interface: `verificarLimiteImoveis`, `verificarLimiteUsuarios`, `verificarLimiteFotos` (`src/lib/entitlements.ts`), e CRM_CLIENTS verificado inline em `clientes/actions.ts` com `pg_advisory_xact_lock` contra race condition. Mensagens de erro são específicas e orientadas à ação, não genéricas.

**Módulos (PlanModule/hasModule) — quadro misto, achado mais crítico desta seção**: apenas 4 dos 17 módulos do catálogo são efetivamente verificados em algum código (`crm`, `custom-domain`, `email-domain`, `email`). Os outros 11 (`leads`, `agenda`, `financeiro`, `marketing`, `ia`, `relatorios`, `integracoes`, `billing`, `portais`, `whatsapp`, `pipeline`) têm linha `PlanModule` configurada por plano, mas **zero leitura em código** — são decorativos (AUD-121-003).

## "Pipeline fora do BASICO" — falha confirmada, não só de UI

O módulo `"pipeline"` existe no catálogo, corretamente desabilitado para BASICO no seed/reconciliação. Mas a rota real (`/app/pipeline`) e o link de navegação checam o módulo `"crm"`, que o BASICO possui — logo, BASICO acessa Pipeline completo sem bloqueio nenhum, em UI e backend (AUD-121-002).

## Comissão configurável por imobiliária

**Não existe.** Confirmado por comentário de auditoria do próprio time em `src/lib/comissao.ts`: nenhum percentual/taxa/configuração de comissão em nenhum model. `Deal.commission` existe no schema, mas o model inteiro é código morto. Gap de produto real (AUD-121-006).

## Telefone de suporte configurável

**Atendido**, mas por plataforma (quem opera o SaaS), não por organização — `PlatformSettings.supportPhone`/`supportHours`. Cada `Organization` tem seu próprio `phone`/`whatsapp` para contato comercial, propósito diferente.

## Valores hardcoded fora de PlanLimit/Plan

Não encontrados em componentes de UI (só placeholders de formulário). A única divergência de "hardcode" é a própria coexistência de dois scripts com valores conflitantes (seed.ts vs. reconciliar-planos-p9.ts).

## Viabilidade técnica dos limites propostos

PREMIUM com 1500 imóveis × 40 fotos implica até 60.000 arquivos de imagem por organização (vs. 40.000 no limite atual). A arquitetura já redimensiona/comprime toda imagem antes de persistir (quando a flag estiver ativa), limitando o custo por foto, mas **não existe hoje nenhum `PlanLimit` agregado de armazenamento total por organização** — só `PHOTOS_PER_PROPERTY`, que é por imóvel. Recomendação técnica: considerar um `PlanLimit` do tipo armazenamento agregado antes de aumentar os limites propostos, já que a estrutura de dados (feature livre) suporta isso sem migration nova.

## Diretrizes de negócio — situação

- "BASICO preserva CRM existente": atendido (BASICO tem módulo `crm` habilitado).
- "Pipeline fora do BASICO": não atendido no enforcement real (ver acima).
- "Comissão configurável por imobiliária": não implementado.
- "Telefone de suporte configurável": atendido (nível plataforma).

## Decisões comerciais pendentes

1. Confirmar se os preços/limites da proposta substituem os valores reconciliados hoje (divergência significativa em PRO/PREMIUM).
2. Decidir, módulo a módulo, implementar gating real ou remover diferenciação fictícia dos 11 módulos decorativos.
3. Decidir se a trava de Pipeline no BASICO ainda é intenção válida de negócio (se sim, correção é pequena — ver `15-ROADMAP-DE-CORRECOES.md`).
