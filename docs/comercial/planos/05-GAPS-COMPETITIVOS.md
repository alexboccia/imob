# 05 — Gaps competitivos

Cruzamento entre o inventário real (`02-INVENTARIO-FUNCIONALIDADES.md`) e o benchmark (`04-BENCHMARK-CONCORRENTES.md`). Cada item abaixo é um recurso presente em pelo menos um concorrente diretamente comparável e **confirmadamente ausente** no nosso produto hoje.

| Recurso do concorrente | Quem oferece | Nosso estado hoje | Evidência |
|---|---|---|---|
| Créditos mensais de IA (geração de texto/criativo) | imooby, ImobiBrasil, Imobzi | **AUSENTE** — zero integração de IA/LLM no código; gerador de criativos é determinístico (sharp+SVG) | `02-INVENTARIO-FUNCIONALIDADES.md` §Marketing |
| Blog imobiliário | imooby (todos os planos) | **AUSENTE** — zero rota/model de blog | `02-INVENTARIO-FUNCIONALIDADES.md` §Site público |
| E-mail profissional no domínio | imooby, ImobiBrasil | **AUSENTE** — não encontrado nenhum provisionamento de caixa de e-mail | Não investigado em módulo dedicado; ausência confirmada por não aparecer em nenhum model/feature do schema |
| Gestão de contratos de locação | ImobiBrasil | **AUSENTE** — não há model de contrato de locação no schema (fora do escopo desta auditoria detalhar, mas não apareceu em nenhuma busca) | — |
| Integrações com portais (Órulo/DWV ou equivalente) | ImobiBrasil | **NÃO CONFIRMADA/provavelmente ausente** — `model PortalListing` existe no schema mas nenhuma integração externa ativa foi localizada | `02-INVENTARIO-FUNCIONALIDADES.md` §Marketing |
| Esteiras/funis de leads configuráveis (nomenclatura do concorrente) | ImobiBrasil | **Equivalente parcial existe**: nosso Pipeline (`PropertyInterest`) já cobre a função central, mas sem a nomenclatura/configuração visual de "esteiras" numeradas por plano | `02-INVENTARIO-FUNCIONALIDADES.md` §CRM |
| Suporte prioritário diferenciado por plano | ImobiBrasil, Jetimob | **AUSENTE como diferenciação por plano** — o canal de suporte (Fase 112) é único para toda a plataforma, sem SLA diferenciado por plano | `docs/operations/incident-response.md` (C3 ainda "a definir") |
| Onboarding exclusivo/dedicado por plano | ImobiBrasil | **AUSENTE** — processo de onboarding hoje é o mesmo para qualquer organização (cadastro + convite de equipe) | `docs/comercial/10-preparacao-operacional.md` (fase anterior) |
| Desconto de pagamento anual | imooby, ImobiBrasil | **AUSENTE** — `Plan.priceMonthlyCents` é só mensal, não há ciclo anual nem desconto no catálogo | `prisma/schema.prisma` (model `Plan`) |
| Domínio personalizado self-service | — (nenhum concorrente comparável verificado neste quesito) | **PARCIAL** — existe no código mas depende de etapa manual de certificado na DigitalOcean | `02-INVENTARIO-FUNCIONALIDADES.md` §Site público |
| Distribuição automática de leads (round-robin) | Nenhum concorrente comparável confirma isso publicamente | **AUSENTE** — mas também não é claramente um diferencial de mercado hoje, dado que não apareceu nas páginas públicas dos concorrentes consultados | `02-INVENTARIO-FUNCIONALIDADES.md` §CRM |

## O que já temos e os concorrentes diretos (imooby/ImobiBrasil) NÃO destacam publicamente

- Isolamento multi-tenant validado extensivamente por testes automatizados (nenhum concorrente expõe esse detalhe técnico comercialmente, mas é um argumento de segurança real e verificável).
- Pipeline com histórico real de mudança de etapa (`PropertyInterestStageHistory`), não apenas "data de última edição".
- Responsável sempre identificado por negociação, mesmo em equipes colaborativas.
- Gerador de criativos com dados reais do imóvel (preço, bairro, foto) — diferencial de qualidade mesmo sem ser "IA".
- Registro de comissão por negociação com split entre participantes e ledger de pagamento parcial — nenhum concorrente consultado detalha esse nível de controle financeiro granular nas páginas públicas.

## Leitura para a decisão comercial

Os gaps de maior recorrência entre os concorrentes diretos (créditos de IA, blog, e-mail profissional) são também os de maior complexidade/custo de implementação (ver `08-ROADMAP-DIFERENCIAIS.md`) — não são "ganhos rápidos". Os gaps de integração com portais e onboarding dedicado dependem de parcerias/processo comercial, não só de código.
