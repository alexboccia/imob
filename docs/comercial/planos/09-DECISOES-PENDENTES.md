# 09 — Decisões pendentes (aguardando o proprietário)

Perguntas objetivas, sem resposta técnica correta — cada uma exige uma escolha comercial/estratégica do proprietário antes de qualquer implementação.

## Preço e limites

1. Mantemos o preço atual do catálogo (R$99/249/499) ou migramos para algo mais próximo da hipótese do briefing (R$99/199/349) e/ou da faixa dos concorrentes diretos (imooby, ImobiBrasil)?
2. Subimos os limites de imóveis/usuários do BASICO e PRO para ficarem mais competitivos (hoje mais conservadores que todos os concorrentes diretos comparáveis), mesmo sem ter medido ainda o custo real de armazenamento por imóvel (`07-ESTUDO-CUSTOS-E-LIMITES.md`)?
3. Vale a pena medir o custo real de armazenamento R2 por foto/imóvel ANTES de aprovar novos limites, para não aprovar um número que gere custo imprevisto?

## Pipeline no BASICO

4. Mantemos Pipeline fora do BASICO (diferencial estrutural forte) ou incluímos (mais alinhado ao padrão percebido de "CRM básico completo" que os concorrentes parecem adotar)? Recomendação desta auditoria: manter fora por ora, revisar com dado real do piloto comercial.

## Lacuna técnica encontrada (não fazia parte do escopo original, mas é bloqueante)

5. **A interface de criação de planos hoje não tem como habilitar módulos** (`PlanModule`) — um plano novo criado pelo Super Admin nasce sem CRM nem nenhum outro módulo. Isso precisa de uma correção de produto (adicionar a UI de módulos ao formulário de criar/editar plano) antes de criarmos qualquer plano novo pela interface — hoje só é contornável via script direto no banco. Aprova-se abrir uma fase específica para corrigir isso?

## Diferenciais de mercado

6. Qual destes diferenciais deve entrar no roadmap de curto prazo, dado o custo/complexidade de cada um (`08-ROADMAP-DIFERENCIAIS.md`)? Em particular: aprovamos investigar créditos de IA como projeto técnico dedicado (custo recorrente, dependência de provedor externo), ou isso fica para quando houver mais clientes pagantes validando a demanda?
7. Para e-mail profissional no domínio — preferimos buscar uma parceria de revenda (Google Workspace/Microsoft 365) em vez de construir isso internamente?

## Marketing e materiais comerciais

8. Confirma que **nenhum material comercial pode chamar o gerador de criativos de "IA"** (é determinístico) nem a distribuição de leads de "automática" (é manual)? Isso afeta textos já publicados em fases anteriores (`docs/comercial/01-apresentacao-comercial.md` e outros) — vale revisar esses textos à luz desta auditoria?

## Imobiliária Demo (próxima fase, NÃO criada nesta)

9. Depois de aprovada a matriz de planos (preço e limites), a Imobiliária Demo (próxima fase) deve ser criada em qual plano — BASICO, PRO ou PREMIUM — para ilustrar melhor a proposta de valor na demonstração comercial?

## Suporte e onboarding

10. Vale formalizar "suporte prioritário" e "onboarding dedicado" como diferenciais reais do PREMIUM, mesmo sabendo que hoje o canal de suporte é único para toda a base (C3 ainda "a definir" desde fases anteriores)? Prometer isso sem capacidade de atendimento real seria um risco comercial.
