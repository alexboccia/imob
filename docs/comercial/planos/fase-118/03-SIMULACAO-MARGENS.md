# 03 — Simulação de viabilidade dos preços-alvo

**Aviso de método**: a maior parte do custo de infraestrutura hoje é compartilhada e quase fixa (`02-CUSTOS-INFRAESTRUTURA.md`), não alocável de forma precisa "por cliente". Os números abaixo são **estimativas de cenário**, não custos medidos — nenhum valor aqui deve ser tratado como contabilidade real.

## Premissas explícitas

- Preços-alvo aprovados na Fase 117: BASICO R$99, PRO R$199, PREMIUM R$349 (mensal, sem desconto anual — não existe ciclo anual no catálogo hoje).
- Custo variável mensurável por organização = armazenamento R2 de fotos (único item com relação direta e calculável a volume por organização, conforme `01-AUDITORIA-ARMAZENAMENTO-R2.md`).
- Custos compartilhados (Neon Free, DigitalOcean, Sentry, Upstash) são tratados como **custo fixo da operação como um todo**, ratados aqui apenas para ilustrar ordem de grandeza — não como alocação contábil formal.
- Taxas de cartão/gateway de pagamento: **não existe gateway de pagamento implementado no produto hoje** (confirmado em fases anteriores) — nenhuma taxa de processamento foi incluída, porque ainda não há mecanismo de cobrança automatizada.

## Custo variável estimado por organização (armazenamento R2)

Usando os limites ATUAIS do catálogo (não os propostos) e o cenário "esperado" (2MB/foto, `01-AUDITORIA-ARMAZENAMENTO-R2.md`):

| Plano | Limite imóveis hoje | Fotos/imóvel hoje | Armazenamento máximo teórico | Custo R2/mês (se 100% do limite usado) |
|---|---:|---:|---:|---:|
| BASICO | 50 | 10 | 50×10×2MB = 1.000MB ≈ 0,98GB | **≈ US$0,015/mês** (dentro da camada gratuita de 10GB) |
| PRO | 250 | 20 | 250×20×2MB = 5.000MB ≈ 4,9GB | **≈ US$0,07/mês** (ainda dentro da camada gratuita agregada, mas próximo do limite se somado a outras organizações) |
| PREMIUM | 1.000 | 40 | 1.000×40×2MB = 40.000MB ≈ 39GB | **≈ US$0,59/mês** |

**Leitura**: mesmo no limite máximo teórico de uso, o custo variável de armazenamento por organização é **inferior a US$1/mês (≈ R$5)** em todos os três planos — irrelevante frente aos preços de R$99/199/349. O armazenamento de fotos **não é um fator de risco de margem** nos limites atuais nem nos propostos (`06-RECOMENDACAO-COMERCIAL.md`), dado que mesmo o cenário "alto consumo" com 1.000 imóveis fica abaixo de US$2,20/mês.

## Rateio ilustrativo de custo fixo compartilhado

Supondo hipoteticamente uma base de **10 organizações pagantes** dividindo os custos fixos atuais (Neon Free = US$0, DigitalOcean ≈ US$5-50/mês dependendo do tier — **NÃO VERIFICADO qual tier está em uso**, Sentry Free ou Team ≈ US$0-26/mês, Upstash Free = US$0, Resend Free = US$0):

| Cenário de custo fixo total/mês | Rateio por organização (÷10) |
|---|---:|
| Conservador (tudo em tier free exceto DO básico, US$5) | **≈ US$0,50/organização** |
| Esperado (DO em US$12 + Sentry Team US$26) | **≈ US$3,80/organização** |
| Alto (DO em US$50 + Sentry Business US$80 + Resend Pro US$20) | **≈ US$15/organização** |

Convertendo pelo valor ilustrativo de ~R$5,10/US$1 (NÃO VERIFICADO, ver `01-AUDITORIA-ARMAZENAMENTO-R2.md`): de **R$2,55** a **R$76,50** por organização/mês, dependendo do cenário de custo fixo e de quantas organizações dividem esse custo.

## Margem de contribuição estimada (receita − custo variável direto)

| Plano | Preço-alvo | Custo variável (R2, pior caso do limite atual) | Margem de contribuição direta |
|---|---:|---:|---:|
| BASICO | R$99,00 | ≈ R$0,08 | **≈ R$98,92 (99,9%)** |
| PRO | R$199,00 | ≈ R$0,36 | **≈ R$198,64 (99,8%)** |
| PREMIUM | R$349,00 | ≈ R$3,00 | **≈ R$346,00 (99,1%)** |

A margem de contribuição **direta** (sem ratear custo fixo compartilhado) é muito alta nos três planos, porque o único custo variável mensurável (armazenamento de fotos) é muito baixo frente ao preço. Isto é esperado para um SaaS cujo custo marginal por cliente é dominado por armazenamento barato, não por processamento pesado ou licenciamento por usuário.

## Margem operacional estimada (após rateio de custo fixo, cenário "esperado" com 10 organizações)

| Plano | Preço-alvo | Rateio de custo fixo (cenário esperado, ≈R$19,40/org) | Margem operacional estimada |
|---|---:|---:|---:|
| BASICO | R$99,00 | R$19,40 | **≈ R$79,52 (80%)** |
| PRO | R$199,00 | R$19,40 | **≈ R$198,64 → R$179,24 (90%)** |
| PREMIUM | R$349,00 | R$19,40 | **≈ R$326,60 (94%)** |

**Esta margem operacional é extremamente sensível ao número de organizações pagantes dividindo o custo fixo** — com 2-3 organizações em vez de 10, o rateio por organização sobe proporcionalmente e a margem do BASICO em particular pode cair de forma relevante. Com muitas organizações (50+), o rateio por organização fica ainda menor e a margem se aproxima da margem de contribuição direta.

## Cenários conservador / esperado / alto consumo (consolidado)

| Cenário | Premissa de custo fixo (10 orgs) | Margem operacional BASICO | Margem operacional PRO | Margem operacional PREMIUM |
|---|---|---:|---:|---:|
| Conservador | ≈R$0,50/org (tudo free) | **≈99%** | **≈99,7%** | **≈99,8%** |
| Esperado | ≈R$19,40/org | **≈80%** | **≈90%** | **≈94%** |
| Alto consumo | ≈R$76,50/org | **≈23%** | **≈61%** | **≈78%** |

## Principais riscos financeiros

1. **Base pequena de organizações pagantes concentra o custo fixo** — com poucos clientes, o rateio por organização pode comer boa parte da margem do BASICO especificamente (o plano mais barato é o mais sensível a isso, em termos percentuais).
2. **Tier real de DigitalOcean/Sentry em produção não confirmado** — o cenário "alto consumo" pode já ser o cenário real hoje; sem acesso ao painel, não dá para confirmar.
3. **Teto compartilhado de 20GB da Neon Free** — não é um custo que aparece na margem por cliente, mas é um risco operacional real: se for atingido, a decisão (upgrade da Neon, hoje vetado por decisão deliberada) tem impacto financeiro direto e abrupto, não gradual.
4. **Limite diário de e-mail do Resend Free (100/dia)** — um pico de onboarding simultâneo de várias imobiliárias pode gerar falha de envio de e-mail (convite/recuperação de senha), não um custo, mas um risco operacional que afeta a experiência do cliente pagante.
5. **Ausência de gateway de pagamento** — os preços-alvo ainda não têm um mecanismo de cobrança automatizada real; a viabilidade financeira aqui é teórica até existir cobrança recorrente de fato.
