# 06 — Recomendação comercial

**Esta é uma recomendação para aprovação do proprietário — nenhuma implementação foi autorizada por este documento.**

## Sobre os preços-alvo (R$99 / R$199 / R$349)

**Viáveis sob a ótica de custo de infraestrutura.** A margem de contribuição direta (após custo variável mensurável de armazenamento R2) é superior a 99% nos três planos (`03-SIMULACAO-MARGENS.md`) — o custo de infraestrutura por organização, nas escalas discutidas, é irrelevante frente a esses preços. O risco real para a viabilidade financeira não está no custo por cliente, e sim em:
1. Uma base pequena de clientes pagantes dividindo um custo fixo compartilhado (sensibilidade alta no BASICO especificamente, em termos percentuais).
2. Tetos compartilhados não investigados exaustivamente (20GB da Neon Free, 100 e-mails/dia do Resend Free) que podem gerar interrupção operacional antes de gerar custo financeiro direto.

**Recomendação**: aprovar os preços-alvo como estão (R$99/199/349), sem alteração — o estudo de custo não encontrou motivo técnico-financeiro para revisá-los. Monitorar o uso agregado da Neon e do Resend conforme a base de clientes crescer, não antes.

## Sobre os limites comerciais

Recomenda-se a **Alternativa 2 (Equilibrada)** de `04-CENARIOS-LIMITES.md`:

| | BASICO | PRO | PREMIUM |
|---|---:|---:|---:|
| Imóveis | 150 | 500 | 1.500 |
| Usuários | 3 | 8 | 20 |
| Fotos/imóvel | 15 | 20 | 40 |
| Clientes | 500 | 5.000 | ilimitado |

Justificativa: fica competitiva frente ao benchmark sem aproximar o teto compartilhado da Neon Free tão rápido quanto a Alternativa 3 (Competitiva). O custo de armazenamento R2 permanece irrelevante em qualquer das três alternativas — a diferença real entre elas é o risco sobre o teto de banco de dados compartilhado, não o custo de fotos.

## Sobre a lacuna de PlanModule

Recomenda-se formalizar isso como uma fase técnica própria, **antes** de criar qualquer plano novo pela interface administrativa (incluindo antes de revisar os limites de BASICO/PRO/PREMIUM via essa mesma interface, já que editar um plano existente não toca em módulos, mas criar um plano novo do zero herdaria o problema). Isso não bloqueia ajustar limites de planos JÁ EXISTENTES (BASICO/PRO/PREMIUM), porque a edição de limites não passa por `PlanModule` — só bloquearia criar um plano adicional novo.

## Sobre o sequenciamento até a Imobiliária Demo

1. Proprietário decide (ou não) revisar os limites conforme `04-CENARIOS-LIMITES.md`.
2. Se decidir revisar, a implementação (edição dos 4 `PlanLimit` via `/platform/plans/[id]/editar`) é uma operação já suportada pela interface existente hoje — não depende de corrigir a lacuna de `PlanModule` (essa lacuna só afeta criação de plano NOVO, não edição de limite de plano existente).
3. A correção de `PlanModule` pode seguir como fase independente, em paralelo ou depois, sem bloquear a revisão de limites.
4. A Imobiliária Demo (PREMIUM) só deve ser criada depois que os limites do PREMIUM estiverem na configuração final decidida, para que a demonstração comercial reflita o catálogo real.

## O que esta auditoria NÃO recomenda

- Não recomenda implementar créditos de IA, distribuição automática de leads ou integrações de portal como parte desta decisão de preço/limite — são itens de roadmap separado (`08-ROADMAP-DIFERENCIAIS.md` da Fase 117), sem relação direta com a viabilidade dos preços-alvo atuais.
- Não recomenda qualquer alteração de preço/limite sem primeiro confirmar o estado real do catálogo em produção (`05-RISCOS-E-DEPENDENCIAS.md`).
