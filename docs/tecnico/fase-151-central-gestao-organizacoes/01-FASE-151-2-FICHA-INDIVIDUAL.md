# Fase 151.2 — Ficha individual da organização

## Escopo entregue

Reestruturação de `/platform/organizations/[id]` em 9 abas, preservando
**1:1** toda consulta, Server Action e componente que já existiam
(`AlterarPlanoForm`, `CobrancaForm`, `OverridesForm`, `EstenderTrialForm`,
`DominioLinha`, `EmailDomainSection`, `ReenviarConviteForm`,
`AdicionarDominioForm`, `DeletarOrganizationForm`, `resolverOnboarding`,
`resolverEntitlementsOrganizacao`, `resolverEstadoAcessoOrganizacao`) —
nenhuma regra de negócio nova foi escrita, nenhuma migration, nenhuma
Server Action nova.

## Abas

| Aba | Conteúdo | Fonte dos dados |
|---|---|---|
| Visão geral | Status, onboarding (card já existente), atalhos para as demais abas | `resolverOnboarding` (pré-existente) |
| Dados cadastrais | Nome, slug, CNPJ, contatos (`OrganizationSettings`) | Campos já existentes no schema — ver limitação abaixo |
| Financeiro | Plano, preço efetivo, trial, Cobrança, Overrides, lista de faturas, link para a Central Financeira | `buscarRelatorioFaturas` (Fase 150), `CobrancaForm`/`OverridesForm` (pré-existentes) |
| Utilização | Usuários/imóveis/clientes CRM/fotos vs. limite do plano | `resolverEntitlementsOrganizacao` (pré-existente) |
| Módulos | Badges de módulos habilitados/desabilitados pelo plano | Relação `plan.planModules` já carregada |
| Usuários | Membros, convite pendente, contagem por perfil | `OrganizationMember` (pré-existente) |
| Domínios | Domínios cadastrados + e-mail transacional | `DominioLinha`/`EmailDomainSection` (pré-existentes) |
| Integrações | Portais configurados, somente leitura | `OrganizationIntegration`, sem `feedTokenHash` no `select` |
| Auditoria | Últimos 50 registros de `PlatformAuditLog` desta organização | Campo `organizationId` já existia no modelo, nunca consumido por uma tela dedicada antes |

A "Zona de risco" (excluir organização) permanece sempre visível, fora de
qualquer aba — ação destrutiva não deve ficar escondida atrás de um clique
extra de navegação.

## Integração com a Central Financeira (sem duplicar motor de cobrança)

A aba Financeiro chama `buscarRelatorioFaturas({ organizationId })`
(Fase 150, `src/lib/billing/dashboard-financeiro.ts`) — mesma função usada
pela Central Financeira, nenhum segundo cálculo. Um link direto leva para
`/platform/cobranca?tab=relatorios&organizationId=...`.

Para organizações `isDemo: true`, essa função retorna lista vazia por
desenho (regra fixa da Fase 150: Demo nunca aparece em dados financeiros
reais) — a aba mostra essa ausência com uma nota explicando o motivo, em
vez de parecer um bug.

## Segurança

- Nenhuma escrita nova: todas as Server Actions usadas já existiam e já
  passavam por `requirePlatformOperator()`/auditoria antes desta fase.
- `IntegracoesTab` nunca seleciona `feedTokenHash` (confirmado no `select`
  da consulta em `page.tsx`) — Platform Admin não vê nem o hash do token
  do feed.
- `AuditoriaTab` nunca renderiza o campo `metadata` do log (que poderia
  conter dados sensíveis conforme o tipo de ação).

## Testes e qualidade

- `tsc --noEmit`: limpo.
- `eslint` em todos os arquivos tocados: limpo.
- Suíte completa: 4192/4192 testes passando (nenhum teste novo nesta
  subfase — é puramente reorganização de apresentação sobre dados e
  regras já cobertos pelos testes existentes de `atualizarCobranca`,
  `OverridesForm`, `resolverEntitlementsOrganizacao` etc.).
- `next build`: concluído sem erros.

## Limitações e pendências (explícitas)

- **Dados cadastrais incompletos frente ao brief**: o brief da Fase 151
  pede razão social, responsáveis e endereço estruturado na ficha
  cadastral. **Nenhum desses campos existe hoje** em `Organization`
  (que só tem `cnpj`, opcional) nem em `OrganizationSettings` (que tem
  telefone/e-mail/redes sociais, não endereço). Criar uma migration
  nova só para preencher essa seção do brief, sem um pedido de negócio
  concreto por trás, contrariaria a seção 12 do próprio brief
  ("verifique se a estrutura existente já atende... antes de qualquer
  migration"). A aba exibe fielmente o que existe hoje.
- **Barras de progresso coloridas** (verde/amarelo/laranja/vermelho) na
  aba Utilização: escopo explícito da Fase 151.3, não implementado
  aqui — mantida a exibição numérica (`total / limite`) já homologada.
- **Checklist de implantação dedicado** (Fase 151.4): o card de
  Onboarding reaproveitado em "Visão geral" já existia antes da Fase
  151 e cobre parcialmente esse objetivo (etapas automáticas detectadas
  por dados reais) — a modelagem completa pedida no brief (etapas
  manuais com operador responsável, observações, filtro por progresso)
  não foi criada nesta subfase.
- **Confirmação visual interativa**: não realizada por mim, pela mesma
  razão já registrada nas Fases 150.1/151.1 — não solicito nem uso
  credenciais do Platform Admin. Roteiro de verificação: abrir uma
  organização real (ex: hboccia imóveis), navegar pelas 9 abas,
  conferir que os valores batem com o que a ficha antiga mostrava
  (mesmos números, só reorganizados), e conferir especificamente que o
  link "Ver na Central Financeira" na aba Financeiro abre a aba
  Relatórios já filtrada pela organização certa.
