# 06 — Proposta BASICO / PRO / PREMIUM

**Esta é uma proposta comercial para aprovação do proprietário — nenhum valor aqui foi implementado ou alterado no catálogo real.**

## Hipótese do briefing vs. configuração atual

| Recurso | Hipótese (briefing) | Atual (seed/reconciliação) |
|---|---|---|
| Preço mensal | R$99 / R$199 / R$349 | **R$99 / R$249 / R$499** |
| Imóveis | 300 / 800 / 2.000 | 50 / 250 / 1.000 |
| Usuários | 3 / 10 / 20 | 1 / 5 / 15 |
| CRM | a avaliar | **Já habilitado nos 3 planos hoje** |
| Pipeline | a avaliar | Só PRO/PREMIUM |
| Marketing (gerador de criativos) | a avaliar | **Sem controle de plano — liberado em todos hoje** |
| Créditos de IA | a definir | Inexistente (feature não implementada) |
| Distribuição automática de leads | a avaliar | Inexistente (sempre manual) |
| Integrações com portais | a avaliar | Inexistente/não confirmada |

A hipótese do preço PRO (R$199) e PREMIUM (R$349) do briefing é **mais barata** que a configuração atual (R$249/R$499). Isso é uma decisão comercial — não uma correção técnica — e precisa ser resolvida explicitamente pelo proprietário (ver `09-DECISOES-PENDENTES.md`).

## Resposta à pergunta central da Parte 7: CRM e Pipeline no BASICO?

**CRM básico (cadastro de clientes/leads) já está no BASICO hoje**, por configuração vigente — não é uma mudança a decidir, é o estado atual. A pergunta real em aberto é sobre **Pipeline** (hoje restrito a PRO/PREMIUM).

Argumentos levantados nesta auditoria:
- **A favor de manter Pipeline fora do BASICO**: cria um degrau de valor claro entre BASICO e PRO (hoje o único degrau real é limite numérico + agenda/relatórios/e-mail/whatsapp/domínio) — sem isso, a diferença PRO vs. BASICO ficaria só em volume (imóveis/usuários/clientes), o que é um upsell mais fraco comercialmente (fácil de contornar "aguentando" no limite do BASICO).
- **Contra manter Pipeline fora do BASICO**: concorrentes diretos (imooby, ImobiBrasil) não parecem segmentar "funil de negociação" como recurso de plano superior — eles segmentam majoritariamente por VOLUME (imóveis/usuários) e por recursos acessórios (IA, e-mail, integrações). Se pipeline for percebido como "básico" do mercado, negá-lo no nosso BASICO pode ser um ponto de atrito na venda de entrada.

**Recomendação desta auditoria**: manter Pipeline fora do BASICO por ora (é o diferencial estrutural mais forte que já temos pronto e testado), mas acompanhar objeção de vendas no piloto comercial — se o primeiro cliente real recusar o BASICO especificamente por falta de pipeline, isso é um sinal concreto para revisar. Não decidir isso preventivamente sem dado de mercado real.

## Matriz proposta para aprovação

| Recurso | BASICO | PRO | PREMIUM |
|---|---|---|---|
| Preço mensal | Manter R$99 (já competitivo e já vigente) | **Avaliar reduzir de R$249 para ~R$179-199** — ficar mais perto da hipótese do briefing e da faixa de imooby/ImobiBrasil | **Avaliar reduzir de R$499 para ~R$329-349** |
| Imóveis | Avaliar subir de 50 para ~150-200 (concorrentes diretos oferecem 300-350 no plano de entrada) | Avaliar subir de 250 para ~600-800 | Avaliar subir de 1.000 para ~1.500-2.000 |
| Usuários | Avaliar subir de 1 para ~2-3 (plano de entrada com 1 usuário só é mais restritivo que todos os concorrentes comparáveis) | Manter ~5-10 | Manter ~15-20 |
| CRM (cadastro/leads) | **Manter habilitado** (já é o caso) | Manter | Manter |
| Pipeline | Manter fora (ver análise acima) — revisar se houver objeção real de vendas | Manter dentro | Manter dentro |
| Marketing (gerador de criativos) | **Avaliar criar um limite de uso** (hoje é ilimitado em qualquer plano — isso pode ser um custo de processamento não controlado conforme a base crescer, ver `07-ESTUDO-CUSTOS-E-LIMITES.md`) | Limite maior ou ilimitado | Ilimitado |
| Créditos de IA | Não oferecer até existir a feature (ver `08-ROADMAP-DIFERENCIAIS.md`) | — | — |
| Distribuição automática de leads | Não oferecer até existir a feature | — | — |
| Integrações com portais | Não oferecer até existir a feature | — | — |

## Por que os números de imóveis/usuários estão sugeridos para subir

Os limites atuais (50/250/1.000 imóveis, 1/5/15 usuários) são **mais conservadores** que todos os concorrentes diretos comparáveis (imooby: 300/800/2.000 imóveis, 3/10/20 usuários; ImobiBrasil: 350/1.000/3.000 imóveis, 1/5/10 usuários). Isso pode ser:
- Uma decisão técnica deliberada (capacidade real de banco/armazenamento ainda não testada em escala — ver `07-ESTUDO-CUSTOS-E-LIMITES.md`, que trata exatamente desse ponto), ou
- Um valor herdado de uma fase anterior sem revisão comercial desde então.

Esta auditoria não tem evidência de qual das duas é o motivo real — é uma **decisão pendente do proprietário**, não uma correção técnica.
