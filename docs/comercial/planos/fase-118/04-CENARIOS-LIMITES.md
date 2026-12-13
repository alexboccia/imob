# 04 — Cenários de limites comerciais

**Nenhum limite existente foi alterado.** Três alternativas apresentadas para decisão do proprietário, com base no benchmark da Fase 117 (`docs/comercial/planos/04-BENCHMARK-CONCORRENTES.md`) e no estudo de custo desta fase (`01-AUDITORIA-ARMAZENAMENTO-R2.md`, `03-SIMULACAO-MARGENS.md`).

## Limites atuais (confirmados no backend, Fase 117)

| | BASICO | PRO | PREMIUM |
|---|---:|---:|---:|
| Imóveis | 50 | 250 | 1.000 |
| Usuários | 1 | 5 | 15 |
| Fotos/imóvel | 10 | 20 | 40 |
| Clientes | 500 | 5.000 | ilimitado |

## Alternativa 1 — Conservadora (manter essencialmente como está)

| | BASICO | PRO | PREMIUM |
|---|---:|---:|---:|
| Imóveis | 50 | 250 | 1.000 |
| Usuários | **2** (ajuste mínimo) | 5 | 15 |
| Fotos/imóvel | 10 | 20 | 40 |
| Clientes | 500 | 5.000 | ilimitado |

- **Benefício comercial**: nenhum risco de custo novo — o perfil de uso já está dentro do que foi auditado como seguro (`03-SIMULACAO-MARGENS.md`). Único ajuste: 1 usuário no BASICO é mais restritivo que qualquer concorrente direto comparável (imooby oferece 3, ImobiBrasil oferece 1 mas no plano mais barato do mercado) — subir para 2 reduz esse ponto de atrito sem mudar a ordem de grandeza de custo.
- **Impacto de custo**: irrelevante (variação de usuário não tem custo de infraestrutura direto, só risco de uso mais intenso do produto por mais pessoas simultâneas).
- **Risco operacional**: nenhum novo. Risco comercial: pode perder negociação contra concorrentes com limites de imóveis/usuários mais altos no plano de entrada.

## Alternativa 2 — Equilibrada (subir parcialmente, ficar entre o atual e o benchmark)

| | BASICO | PRO | PREMIUM |
|---|---:|---:|---:|
| Imóveis | **150** | **500** | **1.500** |
| Usuários | **3** | **8** | **20** |
| Fotos/imóvel | **15** | 20 | 40 |
| Clientes | 500 | 5.000 | ilimitado |

- **Benefício comercial**: fica competitivo sem igualar o teto máximo dos concorrentes (que, segundo o benchmark da Fase 117, muitas vezes publicam limites "folgados" que a maioria dos clientes nunca atinge na prática).
- **Impacto de custo (R2)**: no cenário "esperado" (2MB/foto), 150 imóveis × 15 fotos = 2.250MB ≈ 2,2GB por organização no BASICO — ainda dentro da camada gratuita de 10GB isoladamente, mas se somado a múltiplas organizações nesse plano, pode aproximar-se do teto gratuito agregado mais rápido. Custo real estimado ainda abaixo de US$0,05/mês por organização.
- **Impacto no teto compartilhado da Neon**: subir o limite de CLIENTES/imóveis por organização aumenta linhas no banco — como o Free da Neon tem **20GB no total da conta** (não por organização), esse é o risco real a monitorar nesta alternativa, não o R2.
- **Risco operacional**: moderado — exige acompanhar o uso agregado de banco de dados (Neon) conforme a base de clientes cresce, para decidir a tempo se é necessário revisar a decisão de não fazer upgrade da Neon.

## Alternativa 3 — Competitiva (alinhar com o teto do benchmark: imooby/ImobiBrasil)

| | BASICO | PRO | PREMIUM |
|---|---:|---:|---:|
| Imóveis | **300** | **800** | **2.000** |
| Usuários | **3** | **10** | **20** |
| Fotos/imóvel | **20** | 30 | 40 |
| Clientes | 500 | 5.000 | ilimitado |

- **Benefício comercial**: equivale aos limites publicados por imooby (300/800/2.000 imóveis, 3/10/20 usuários) — elimina qualquer objeção de "concorrente oferece mais" na venda.
- **Impacto de custo (R2)**: no cenário "esperado", 300 imóveis × 20 fotos = 6.000MB ≈ 5,9GB por organização no BASICO — já se aproxima isoladamente da camada gratuita de 10GB. Com poucas organizações no plano máximo de uso, o custo R2 total pode superar a camada gratuita e passar a gerar cobrança real (ainda que pequena, calculável por `01-AUDITORIA-ARMAZENAMENTO-R2.md`).
- **Impacto no teto compartilhado da Neon**: risco mais alto que as outras duas alternativas — se muitas organizações usarem o limite máximo simultaneamente, o teto de 20GB da conta Free da Neon pode ser atingido antes do esperado, forçando uma decisão sobre a restrição vigente de não fazer upgrade.
- **Risco operacional**: mais alto das três alternativas — recomienda-se só adotar esta alternativa após confirmar: (a) o tier real de DigitalOcean em uso hoje suporta o volume de requisições esperado; (b) há um plano de monitoramento do uso agregado de armazenamento Neon antes de a base crescer.

## Recomendação desta auditoria (não é decisão final — ver `06-RECOMENDACAO-COMERCIAL.md`)

A **Alternativa 2 (Equilibrada)** é a que melhor concilia competitividade comercial com o risco real identificado (teto compartilhado da Neon, não o custo de R2, que é irrelevante em qualquer das três alternativas). A Alternativa 3 só deveria ser adotada com um plano de monitoramento de uso agregado de banco de dados já em vigor, dado que o veto a upgrade da Neon é uma decisão deliberada e vigente.
