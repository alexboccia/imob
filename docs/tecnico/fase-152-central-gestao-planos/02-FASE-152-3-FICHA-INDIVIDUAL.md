# Fase 152.3 — Reestruturação da ficha individual do plano

## Escopo entregue

Reestruturação de `/platform/plans/[id]` em 8 abas (Visão geral, Dados
gerais, Preços e condições, Limites, Funcionalidades, Organizações,
Desempenho, Auditoria). A edição continua centralizada em
`/platform/plans/[id]/editar` (`EditarPlanoForm`/`atualizarPlano`,
inalterados) — esta ficha é leitura, com links para a tela de edição
onde apropriado, evitando duplicar o mesmo formulário em dois lugares.

## Achado crítico confirmado nesta subfase

Por leitura direta de `atualizarPlano`
(`src/app/platform/plans/[id]/actions.ts`): **alterar o preço ou os
limites de um plano afeta IMEDIATAMENTE toda organização vinculada que
não tenha um override comercial próprio** — não é uma mudança "só para
novas contratações" por padrão. O comentário no próprio código confirma
que essa é uma decisão V1 deliberada, não um bug. A aba "Preços e
condições" expõe esse comportamento explicitamente (aviso visível), e a
aba "Organizações" marca com um selo "(override)" cada organização que
está protegida dessa mudança automática, pra o Super Admin nunca ser
surpreendido por ela. Isso também redefine o escopo real da Fase 152.4:
"separar preço de catálogo do contratado" não precisa ser construído do
zero — `priceMonthlyCentsOverride`/`OrganizationLimitOverride` (Fase
P.9) já são esse mecanismo; 152.4 precisa, isso sim, dar uma
**interface** para aplicar mudanças seletivamente (hoje é tudo ou nada
pelo override manual por organização).

## O que foi implementado

- **`src/lib/platform/plano-detalhe.ts`** (novo): `buscarOrganizacoesDoPlano`
  (lista organizações com valor efetivamente contratado via
  `precoEfetivoCents`, utilização básica, próxima cobrança),
  `buscarDesempenhoPlano` (MRR/ARR/assinaturas ativas exatos; novas
  assinaturas via `BillingEvent.payload.planId`, já gravado desde a
  Fase 150; cancelamentos **aproximados**, documentado abaixo),
  `buscarHistoricoPrecoPlano` (lê `PlatformAuditLog` ação
  `PLAN_UPDATED`, já gravado desde a Fase P.9 — nenhuma tabela de
  versionamento nova).
- **Dados gerais**: mostra só os campos que existem (`name`, `code`,
  `description`, `active`). Ordem de apresentação, visibilidade pública
  e plano padrão **não existem como campos no schema** — a tela
  documenta isso explicitamente em vez de fingir que são configuráveis.
- **Desempenho**: cancelamentos por plano são uma aproximação —
  `BillingEvent` de cancelamento não registra qual era o plano no
  momento do evento (só `ASSINATURA_INICIADA` grava `planId` no
  payload). Documentado na própria tela, nunca apresentado como exato.

## Segurança e performance

- `requirePlatformOperator()` — inalterado.
- Nenhuma escrita nova — 100% leitura.
- `buscarOrganizacoesDoPlano`/`buscarDesempenhoPlano` rodam cada uma em
  1-2 consultas (organizações com relações aninhadas), nunca uma
  consulta por organização.
- `BillingEvent` (tenant-scoped) é lido via `prismaPlatform` quando a
  consulta é cross-tenant por desenho (filtrar por mês, não por
  organização) — confirmado, mesma regra desde a Fase 150.

## Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- `tests/integration/platform-plano-detalhe.test.ts` (novo, 5 testes,
  isolados por `planId` próprio):
  - IA/IB) valor contratado reflete override quando existe, catálogo
    quando não existe.
  - IC/ID) MRR/assinaturas ativas do plano excluem Demo.
  - IE) histórico de preço lê o audit log e ignora alterações que não
    mudaram o preço.
- Suíte completa: **4229/4229 testes passando** (5 novos).
- `next build`: concluído sem erros.

## Limitações e pendências

- **Ordem de apresentação, visibilidade pública, plano padrão**: campos
  inexistentes, documentados na aba Dados gerais — ficam para 152.4/152.5
  se houver um pedido de negócio concreto.
- **Preço anual**: não suportado (sem campo no schema) — documentado na
  aba Preços, não inventado.
- **Cancelamentos/upgrades/downgrades específicos de um plano**: não
  calculáveis com precisão hoje (ver achado acima) — exigiria gravar o
  plano no momento do evento de cancelamento/troca, mudança de escopo
  maior que esta subfase.
- Confirmação visual interativa: não realizada por mim — mesma razão de
  sempre.
