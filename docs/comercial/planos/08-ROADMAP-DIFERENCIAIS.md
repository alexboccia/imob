# 08 — Priorização de diferenciais

Nenhum destes itens foi desenvolvido nesta fase — classificação para orientar decisão futura do proprietário.

| # | Recurso | Valor comercial | Complexidade técnica | Custo operacional | Dependências externas | Estado atual | Prioridade recomendada |
|---|---|---|---|---|---|---|---|
| 1 | Importação de imóveis em massa | Alto — citado como ausência já na Fase 113 | Média (parsing de planilha, mapeamento de campos, validação em lote) | Baixo (uso pontual, não recorrente) | Nenhuma | AUSENTE | **Alta** — remove fricção real de onboarding de clientes com base existente |
| 2 | Distribuição automática de leads | Médio — nenhum concorrente direto comparável anuncia isso publicamente (ver `04-BENCHMARK-CONCORRENTES.md`) | Média (regra de rodízio/carga, precisa decidir critério: round-robin puro? por carga? por especialidade?) | Baixo | Nenhuma | AUSENTE (hoje 100% manual) | **Média** — valor real mas não é o que está fazendo os concorrentes venderem mais, pela evidência pública disponível |
| 3 | Integrações com portais imobiliários (Órulo/DWV ou equivalentes BR) | Alto — ImobiBrasil usa isso como diferencial de plano superior | Alta (API de terceiro, mapeamento de schema, sincronização bidirecional, SLA de terceiro) | Médio-Alto (depende de custo do parceiro) | **Sim, crítica** — depende de acordo/API de terceiro | AUSENTE | **Média-Alta**, mas só depois de validar demanda real com clientes pagantes (custo de integração é alto para implementar "no escuro") |
| 4 | Créditos mensais de IA | Alto — presente em 3 dos 4 concorrentes diretos comparáveis com dados públicos | Alta (integração de LLM real, nunca existiu no produto até hoje, exige escolha de provedor, custo por token, limitação de uso, moderação de conteúdo) | Médio-Alto (custo por token é recorrente e escala com uso) | **Sim** — provedor de IA externo | AUSENTE (zero integração hoje) | **Alta** comercialmente, mas **exige projeto técnico próprio** antes de prometer — não é uma extensão simples do gerador de criativos atual (que é determinístico) |
| 5 | Blog imobiliário | Médio — só um concorrente direto confirma publicamente (imooby) | Média (CMS simples por organização, SEO, mas reaproveitaria padrões já existentes de conteúdo multi-tenant) | Baixo | Nenhuma | AUSENTE | **Média** |
| 6 | Domínio personalizado | Médio — nenhum concorrente direto destaca isso como diferencial pago | Baixa-Média (código já existe, falta só o fluxo de ativação ponta a ponta e automatizar a etapa manual de certificado) | Baixo | DigitalOcean (certificado) | **PARCIAL** — mais próximo de pronto do que qualquer outro item desta lista | **Alta relativa a esforço** — é o diferencial com menor distância até "pronto" |
| 7 | Gestão de contratos de locação | Alto — se o produto for posicionar-se também para administração de aluguel | Alta (novo domínio de negócio inteiro: contrato, reajuste, repasse, inadimplência) | Alto | Possivelmente jurídico/financeiro | AUSENTE | **Baixa no curto prazo** — é essencialmente um produto novo dentro do produto, não uma feature incremental |
| 8 | E-mail profissional no domínio | Médio — presente em 2 concorrentes diretos | Média (provisionamento de caixa de e-mail, geralmente via revenda de um provedor — Google Workspace/Microsoft 365 como parceiro) | Médio (custo recorrente por caixa, normalmente repassado ao cliente) | **Sim** — provedor de e-mail terceiro | AUSENTE | **Baixa-Média** — mais fácil de resolver como parceria comercial (revenda) do que como feature de engenharia própria |
| 9 | Suporte prioritário (diferenciado por plano) | Médio — presente em ImobiBrasil/Jetimob | Baixa técnica (é majoritariamente processo, não código) | Médio (depende de dedicar pessoa/tempo) | Nenhuma | AUSENTE como diferenciação (canal único hoje) | **Média** — barato de prometer, mas precisa de capacidade real de atendimento antes de vender como diferencial |
| 10 | Teste grátis e onboarding dedicado | Alto para conversão comercial | Baixa (trial já existe via `isTrial`/`trialDays` no `Plan` — falta só o processo comercial de onboarding dedicado, não é código) | Médio (tempo humano de onboarding) | Nenhuma | **PARCIAL** — trial técnico já existe (STARTER), onboarding dedicado como processo comercial não está formalizado | **Alta** — é majoritariamente processo comercial, baixo custo de engenharia |

## Leitura de prioridade geral

**Baixo custo de engenharia, alto valor comercial (fazer primeiro se aprovado)**: #1 (importação em massa), #6 (finalizar domínio personalizado), #10 (formalizar onboarding/trial).

**Alto valor mas exige projeto técnico real antes de prometer**: #4 (IA) e #3 (integrações com portais) — não devem entrar em material comercial como "em breve" sem orçamento e prazo aprovados, dado o custo recorrente e a dependência externa.

**Mais fácil como parceria comercial do que como engenharia própria**: #8 (e-mail profissional).

**Fora do escopo razoável de curto prazo**: #7 (gestão de contratos de locação) — é um produto adjacente, não uma feature.
