# 14 — Pendências para lançamento

Nenhuma destas pendências foi resolvida nesta fase, por decisão explícita do briefing (fora de escopo, ou dependente de decisão comercial/acesso externo).

## Pendentes de decisão comercial

| Pendência | Achado da Fase 121 | Depende de |
|---|---|---|
| Preços/limites finais dos planos (R$99/199/349 vs. valores reconciliados reais) | AUD-121-005 | Decisão do proprietário/comercial — arquitetura já pronta (`src/lib/plan-catalog.ts`) para aplicar sem duplicação |
| Gating real (ou remoção) dos módulos `agenda`, `financeiro`, `relatorios`, `leads`, `marketing`, `ia`, `integracoes`, `billing`, `portais`, `whatsapp` | AUD-121-003 | Mandato comercial explícito, como o que já existia para o Pipeline — sem ele, nenhuma trava foi criada |
| Regra completa de cálculo de comissão (percentual por tipo de negócio? split imobiliária/corretor?) | AUD-121-006 | Decisão de produto — a infraestrutura (percentual padrão configurável) já está pronta para receber essa regra quando definida |
| Modelo de billing self-service vs. vendas assistidas | AUD-121-017 | Decisão de negócio — arquitetura técnica (`BillingProvider`) já preparada, nenhum provedor escolhido |

## Pendentes de acesso externo / operacionais (herdadas da Fase 120, não alteradas)

| Pendência | Depende de |
|---|---|
| Rotação da credencial Neon exposta (duas vezes em chat) | Acesso ao painel Neon + DigitalOcean — adiado para a etapa final de lançamento por decisão do proprietário |
| Backup real de produção + restauração validada | Credencial rotacionada |
| Publicação das Etapas 120-D/E em produção | Backup real validado |
| Validação visual da compressão de imagens (120-B) com fotos reais | Amostra de fotos reais autorizadas |
| Confirmação de que o Upstash (rate limiting) está configurado em produção | Acesso ao painel da DigitalOcean |

## Pendentes de decisão de produto (não bloqueantes)

| Pendência | Achado |
|---|---|
| CSRF dedicado em rotas REST autenticadas sensíveis | AUD-121-009 |
| Segregação de visão de equipe no CRM por responsável | AUD-121-010 |
| Teste de domínio customizado contra CNAME real | AUD-121-011 |
| Exclusão real de imóvel na UI (hoje só mudança de status) | AUD-121-012 |
| Pré-requisitos da Imobiliária Demo (`isDemo`, gate de e-mail por organização) | Fase 121, `11-IMOBILIARIA-DEMO.md` |

## O que está concluído e testado, sem pendência

- Isolamento multi-tenant dos 6 modelos (AUD-121-001).
- Separação CRM/Pipeline (AUD-121-002).
- Cobertura de teste da exclusão de organização (AUD-121-004).
- Consolidação da fonte única de planos (AUD-121-005).
- Infraestrutura de comissão configurável (AUD-121-006, parte técnica).
- Arquitetura de billing (AUD-121-017, parte técnica).
- Telefone de suporte (já estava correto, confirmado).
- Onboarding (já estava correto, confirmado).

**Nenhum commit, push, deploy, migration em produção ou alteração de dado real foi executado nesta fase.**
