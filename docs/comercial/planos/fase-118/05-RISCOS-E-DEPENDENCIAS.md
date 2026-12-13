# 05 — Riscos e dependências

Pontos que impedem uma decisão comercial definitiva hoje.

## Falta de confirmação dos preços/limites praticados em produção

Os valores de `BASICO`/`PRO`/`PREMIUM` auditados na Fase 117 vêm do seed/script de reconciliação (`prisma/seed.ts`, `scripts/reconciliar-planos-p9.ts`), não de uma leitura do banco de produção real. Um Super Admin pode ter editado preço/limites manualmente via `/platform/plans/[id]/editar` desde então, sem deixar rastro fora do `PlatformAuditLog`. **Decisão real de preço/limite exige confirmar o estado atual do banco de produção antes de qualquer alteração.**

## Ausência de medição real de custos

Nenhum valor de custo nesta fase é medido — todos são calculados a partir de preços oficiais de fornecedor (confirmados com fonte e data) aplicados a cenários hipotéticos de uso (tamanho médio de foto, número de organizações, volume de e-mail). Em particular:
- O tamanho médio real de foto enviada por corretores não foi medido (não há como medir sem acesso ao bucket R2 de produção, fora do escopo autorizado desta fase).
- O tier real de DigitalOcean/Sentry em uso em produção não foi confirmado (sem acesso ao painel).
- O volume real de e-mails/mês enviados pela plataforma não foi confirmado.

## Lacuna da interface administrativa de PlanModule

Confirmado na Fase 117: a interface de criar/editar plano não tem como habilitar/desabilitar módulos (`PlanModule`) — um plano novo nasce sem nenhum módulo habilitado, inclusive CRM. **Esta lacuna permanece como uma fase técnica independente, não autorizada para execução nesta fase nem na 117.** Qualquer decisão de criar um plano novo pela interface hoje herda esse risco.

## Impacto potencial sobre organizações existentes

Qualquer mudança futura de limite/preço do catálogo **não afeta organizações já existentes automaticamente** — confirmado em fases anteriores: trocar o valor de um `PlanLimit`/`priceMonthlyCents` no catálogo só se aplica a quem está naquele plano sem override; organizações com `OrganizationLimitOverride`/`priceMonthlyCentsOverride` mantêm sua condição negociada independentemente da mudança de catálogo. Isso é uma proteção já existente, não um risco novo, mas precisa ser comunicado corretamente na decisão comercial (mudar o catálogo não renegocia contratos já assinados).

## Necessidade de validar capacidade e margem com dado real

As margens estimadas em `03-SIMULACAO-MARGENS.md` dependem fortemente do número de organizações pagantes dividindo o custo fixo compartilhado — um número hoje desconhecido (pré-piloto comercial). **A margem real só poderá ser confirmada após haver clientes pagantes reais e custo de infraestrutura medido por pelo menos um ciclo de cobrança.**

## Restrições de funcionalidades anunciáveis

Reforçando o achado da Fase 117: nenhuma funcionalidade inexistente (créditos de IA, distribuição automática de leads, integrações de portal, e-mail profissional) deve aparecer em qualquer proposta de limite ou matriz comercial desta fase como se já estivesse disponível — todas seguem como `AUSENTE`, só entram no roadmap se e quando aprovadas e implementadas (`docs/comercial/planos/08-ROADMAP-DIFERENCIAIS.md`).

## Dependências da futura Imobiliária Demo

A Fase 117 registrou a decisão do proprietário de criar a Imobiliária Demo no plano PREMIUM (futuramente, não nesta fase nem na 117). Isso significa que a demonstração comercial vai ilustrar os limites e módulos do PREMIUM **conforme estiverem definidos no momento da criação** — se os limites forem revisados antes disso (`04-CENARIOS-LIMITES.md`), a demo deve refletir os valores já decididos, não os valores atuais auditados aqui. Nenhuma ação foi tomada nesta fase quanto a isso — é só uma dependência de sequenciamento a observar quando a Imobiliária Demo for de fato criada.
