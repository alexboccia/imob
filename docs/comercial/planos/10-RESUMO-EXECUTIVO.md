# 10 — Resumo executivo — Fase 117

**Veredito: AGUARDANDO APROVAÇÃO COMERCIAL.** Auditoria pura — nenhuma funcionalidade implementada, nenhum plano/preço/limite alterado, nenhuma migration executada, Imobiliária Demo não criada, nenhum commit/push realizado (aguardando autorização).

## A. O que já temos

- Pipeline de negociação real e testado (`PropertyInterest`), com histórico de etapa verdadeiro, responsável sempre identificado, comissão registrada manualmente por negociação com split entre participantes e ledger de pagamento.
- Gerador de criativos de divulgação com dados reais do imóvel (preço/bairro/foto), em 3 formatos + carrossel — determinístico, sem custo de IA.
- CRM com captura de leads (inclusive tratamento de identidade ambígua via `LeadCapture`), agenda/visitas, analytics.
- Administração de planos dinâmica (Fase 114): preços, limites numéricos, overrides por organização com histórico de auditoria completo.
- Isolamento multi-tenant validado extensivamente, enforcement real no backend para os 4 limites numéricos hoje existentes (nenhum "limite de papel" encontrado).
- Site público por imobiliária com SEO, personalização de marca (catálogo de temas), telefone de suporte da plataforma configurável.

## B. O que falta

- Créditos de IA, blog, e-mail profissional, integrações com portais (Órulo/DWV) — presentes em concorrentes diretos, ausentes aqui.
- Distribuição automática de leads — hoje 100% manual.
- Importação de imóveis em massa — ausência já conhecida desde a Fase 113.
- Interface para habilitar módulos (`PlanModule`) em um plano novo — lacuna técnica real encontrada nesta auditoria, não fazia parte do escopo original do briefing.
- Domínio personalizado self-service de ponta a ponta (hoje depende de etapa manual).

## C. Matriz atual

BASICO já inclui CRM (cadastro de clientes/leads), mas não Pipeline/Agenda/Relatórios. PRO e PREMIUM têm praticamente todos os módulos comerciais. Preços hoje: R$99/249/499. Limites hoje (imóveis/usuários/fotos/clientes): 50/1/10/500 (BASICO), 250/5/20/5.000 (PRO), 1.000/15/40/ilimitado (PREMIUM). Ver `03-MATRIZ-ATUAL-POR-PLANO.md` para a tabela completa e a ressalva de que isso é o valor do SEED, não confirmado contra produção real.

## D. Matriz recomendada

Manter CRM no BASICO (já é a realidade). Avaliar subir limites de imóveis/usuários do BASICO e PRO para ficarem competitivos com imooby/ImobiBrasil. Avaliar reduzir o preço de PRO/PREMIUM para ficar mais perto da hipótese do briefing. Não oferecer IA/distribuição automática/integrações de portal até existirem de fato. Ver `06-PROPOSTA-BASICO-PRO-PREMIUM.md`.

## E. Precificação

R$99 (BASICO) já é competitivo e coincide com a hipótese do briefing. R$199/349 (PRO/PREMIUM) do briefing são **mais baixos** que o catálogo atual (R$249/499) — decisão comercial pendente, não um erro técnico. Posicionamento fica na faixa de imooby/ImobiBrasil/Jetimob; Kenlo e Imobzi operam em ticket mais alto com funcionalidades mais amplas (assinatura eletrônica, CRM financeiro), não são comparáveis diretos de porte. Ver `04-BENCHMARK-CONCORRENTES.md`.

## F. Riscos

- **Lacuna real**: plano novo criado pela UI hoje nasce sem nenhum módulo habilitado (inclusive sem CRM) — precisa de correção de produto antes de confiarmos na criação de planos pela interface.
- **Risco de comunicação comercial**: o gerador de criativos NÃO é IA (é determinístico) e a distribuição de leads NÃO é automática — material comercial que afirme o contrário seria factualmente incorreto.
- Valores do catálogo (preço/limites) auditados vêm do seed/script de reconciliação, **não confirmados contra produção real** — podem ter sido editados manualmente desde então, sem deixar rastro fora do `PlatformAuditLog`.
- Subir limites de imóveis sem medir custo real de armazenamento por foto é um risco financeiro não quantificado.

## G. Decisões necessárias

Ver lista completa e numerada em `09-DECISOES-PENDENTES.md` — cobre preço/limites, Pipeline no BASICO, a correção da lacuna de módulos, priorização de diferenciais, parceria vs. construção própria para e-mail profissional, revisão de materiais comerciais existentes, plano da futura Imobiliária Demo, e formalização (ou não) de suporte/onboarding diferenciados.

---

**Nenhuma alteração funcional foi executada. Nenhuma configuração de produção foi modificada. A Imobiliária Demo não foi criada. Aguardando aprovação comercial do proprietário antes de qualquer implementação.**
