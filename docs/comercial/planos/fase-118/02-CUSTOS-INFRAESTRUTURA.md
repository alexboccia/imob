# 02 — Custos de infraestrutura por componente

Preços oficiais consultados direto nas páginas dos fornecedores em **2026-10-12** (URLs citadas). Separação explícita: **fixo** (não varia com uso), **variável** (cresce com volume), **compartilhado** (um recurso serve todas as organizações, não é alocável a uma só).

## 1. Banco de dados — Neon PostgreSQL
Fonte: https://neon.com/pricing (consultado 2026-10-12)

| Plano | Custo | Limites relevantes |
|---|---|---|
| **Free** (em uso hoje — decisão deliberada de não fazer upgrade) | US$0 | 100 projetos, 10 branches/projeto, 100 CU-hours/projeto de computação, **1 GB de storage por projeto, 20 GB no total da conta** |
| Launch (próximo nível, não contratado) | Computação US$0,106/CU-hora; storage US$0,35/GB-mês | 100 projetos, egress 500GB/projeto incluso |
| Scale | Computação US$0,222/CU-hora; storage US$0,35/GB-mês | 1.000 projetos |

**Classificação**: compartilhado (todas as organizações usam o mesmo banco/projeto) + fixo enquanto permanecer no Free. **Risco real**: o limite de 20 GB no total da conta Free é um teto duro compartilhado por TODAS as organizações — crescer a base de clientes ou subir limites de catálogo (mais imóveis/clientes por organização) consome esse teto coletivamente, não por organização. Linhas de banco de dados (Property, Person, PropertyInterest etc.) pesam poucos KB cada — o fator que mais pesa no tamanho do banco não são essas tabelas, e sim índices e histórico (`PropertyInterestStageHistory`, `ActivityLog`, `PlatformAuditLog`) que crescem indefinidamente sem rotina de expurgo conhecida (não investigado em profundidade nesta fase).

## 2. Armazenamento de imagens — Cloudflare R2
Ver `01-AUDITORIA-ARMAZENAMENTO-R2.md` para o detalhamento completo. Resumo: US$0,015/GB-mês + operações, com camada gratuita de 10GB/1M/10M por mês. **Classificação**: variável (cresce com imóveis × fotos × tamanho), mas de ordem de grandeza baixa nas escalas discutidas (menos de US$3/mês mesmo em cenário de alto consumo com 1.000 imóveis).

## 3. Hospedagem/processamento — DigitalOcean App Platform
Fonte: https://www.digitalocean.com/pricing/app-platform (consultado 2026-10-12)

| Tier | Custo | Recursos |
|---|---|---|
| Free | US$0 | até 3 apps estáticos, 1 GiB transferência/app |
| Básico (contêiner fixo) | A partir de **US$5/mês** (1 vCPU, 512 MiB) até US$50/mês (2 vCPU, 4 GiB) | HTTPS automático, CDN global, autoscaling por CPU em alguns tiers |
| IP de egress dedicado | +US$25/mês | — |
| Transferência excedente | US$0,02/GiB | — |

**NÃO VERIFICADO qual tier está em uso hoje em produção** — não há acesso ao painel. **Classificação**: fixo mensal (não varia diretamente por organização) + compartilhado (todas as organizações rodam no mesmo serviço/processo).

## 4. Transferência de dados (egress)
Egress do R2 é **gratuito** (ver item 2). Egress da DigitalOcean além do incluso é US$0,02/GiB. Nenhum medidor de volume real de tráfego foi encontrado nesta auditoria — **NÃO VERIFICADO**.

## 5. Autenticação
NextAuth v5 é biblioteca própria, sem custo de serviço externo — autenticação não gera custo de infraestrutura de terceiro. **Classificação**: sem custo direto.

## 6. E-mails transacionais — Resend
Fonte: https://resend.com/pricing (consultado 2026-10-12)

| Plano | Custo | Volume incluso |
|---|---|---|
| Free | US$0 | 3.000 e-mails/mês, **máximo 100/dia** |
| Pro | US$20/mês | 50.000/mês |
| Pro | US$35/mês | 100.000/mês |
| Scale (acima) | US$90 a US$1.150/mês | 100.000 a 2.500.000/mês |

**Classificação**: compartilhado (toda a plataforma usa a mesma conta Resend) + variável por volume. Usos confirmados no produto: convite de membro, recuperação de senha, cadastro de imobiliária, contato público, cadastro de organização (`src/lib/email.ts`, 5 funções). **Risco real do limite diário de 100/dia no Free**: com poucas organizações ativas isso provavelmente é suficiente, mas um pico de convites/recuperações de senha em um único dia (ex.: onboarding de várias imobiliárias no mesmo dia) pode bater no limite diário antes do mensal — **NÃO VERIFICADO quantos e-mails/dia a base atual gera**.

## 7. Monitoramento e logs — Sentry
Fonte: página pública de preços da Sentry, consultada via busca em 2026-10-12 (não foi possível confirmar com WebFetch direto nesta sessão — **classificar como confiança menor que os demais itens desta tabela**, mas vindo da própria página oficial do produto)

| Plano | Custo | Inclui |
|---|---|---|
| Developer (free) | US$0 | 1 usuário, 5k erros/mês, retenção 30 dias |
| Team | US$26/mês (cobrança anual) | usuários ilimitados, 50k erros/mês |
| Business | US$80/mês (cobrança anual) | mesmas quotas + recursos extras |

**Classificação**: compartilhado + fixo por tier. **NÃO VERIFICADO** qual plano está em uso hoje (o free tier só permite 1 usuário — se mais de uma pessoa da equipe precisa ver os erros do Sentry, o Free não é suficiente).

## 8. Rate limiting — Upstash Redis
Fonte: https://upstash.com/pricing (consultado 2026-10-12)

| Plano | Custo | Inclui |
|---|---|---|
| Free | US$0 | 256 MB, 500.000 comandos/mês, **permanente** (não expira) |
| Pay-as-you-go | US$0,20/100k comandos além do free | 1GB storage grátis, 200GB bandwidth grátis/mês |

**Classificação**: compartilhado + variável. Confirmado em fases anteriores: sem essas variáveis configuradas, o rate limiting fica desativado (fail-open) — ou seja, o custo de TER rate limiting ativo em produção é, na prática, provavelmente zero (dentro do free tier) nas escalas atuais, mas é um ponto a monitorar se o tráfego de login/formulários crescer.

## 9. Backups
Não investigado tecnicamente a fundo nesta fase (fora do escopo de custo de R2/compute) — `docs/operations/database-restore-runbook.md` já registra que a janela de PITR da Neon está "A CONFIRMAR" desde fases anteriores. **NÃO VERIFICADO** se backups adicionais (fora do mecanismo nativo do Neon) geram custo.

## 10. Serviços de IA (futuro, não implementado)
Nenhuma integração existe hoje (confirmado na Fase 117) — qualquer estimativa de custo seria inteiramente hipotética (depende do provedor escolhido, modelo, volume de uso por crédito). Não incluído nesta auditoria por não haver nenhuma implementação para medir ou projetar com base real.

## Resumo — fixo vs. variável vs. compartilhado

| Componente | Fixo | Variável | Compartilhado |
|---|---|---|---|
| Neon (DB) | Sim, enquanto Free | — | Sim — teto único de 20GB para toda a base |
| R2 (storage) | — | Sim, por imóvel/foto | Não — já é por organização via prefixo de chave |
| DigitalOcean (app) | Sim, por tier | — | Sim — um único processo serve todas as organizações |
| Resend (e-mail) | Sim, por tier/free | Sim, por volume | Sim — uma conta para toda a plataforma |
| Sentry | Sim, por tier | — | Sim |
| Upstash | Sim (free) | Sim (pay-as-you-go) | Sim |

**Conclusão**: a maior parte do custo de infraestrutura hoje é **compartilhada e praticamente fixa** (Neon Free, DigitalOcean, Sentry, Upstash Free) — não escala linha-a-linha por organização. O único custo verdadeiramente variável por organização, de forma mensurável, é o armazenamento R2 de fotos, e mesmo esse é de ordem de grandeza baixa (ver `01-AUDITORIA-ARMAZENAMENTO-R2.md`). Isso significa que o **custo marginal de adicionar UMA organização nova** à base atual é muito baixo — o risco real de custo está em **esgotar um teto compartilhado** (os 20GB da Neon Free, o limite diário de e-mail do Resend) com uma base maior, não no custo por cliente individual.
