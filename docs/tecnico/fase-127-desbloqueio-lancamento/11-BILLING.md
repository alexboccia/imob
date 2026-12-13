# 11 — Provedor de billing

## Arquitetura existente — compatibilidade avaliada

`src/lib/billing/provider.ts` (contrato `BillingProvider`, tabela de transições de estado, modelos `Subscription`/`Invoice`/`Payment`/`BillingEvent` no schema) foi desenhado de propósito **neutro a provedor** — qualquer integração real implementaria a mesma interface (`criarAssinatura`, `cancelarAssinatura`, `interpretarWebhook`), com idempotência exigida em toda escrita.

## Nota de proveniência

As características de cada provedor na matriz abaixo refletem conhecimento geral de mercado (não verificado por consulta às documentações oficiais atuais nesta sessão) — antes de decidir, confirmar taxas, termos e suporte a Pix/cartão diretamente com cada provedor, já que essas informações mudam com o tempo.

## Matriz de decisão

| Critério | Stripe | Pagar.me | Iugu | Observação |
|---|---|---|---|---|
| Assinaturas mensais | Suporta nativamente | Suporta nativamente | Suporta nativamente | Os três atendem o requisito básico |
| Pix | Via integração de pagamento único, não nativo em assinaturas recorrentes | Suporte nativo a Pix | Suporte nativo a Pix | Critério relevante para o mercado brasileiro — Stripe é o mais limitado aqui |
| Cartão de crédito recorrente | Suporte maduro, documentação extensa | Suporte maduro | Suporte maduro | Equivalentes |
| Webhooks | Padrão robusto, amplamente documentado | Suporta | Suporta | O contrato `interpretarWebhook` já existe para qualquer formato |
| Renovação automática | Nativa | Nativa | Nativa | Equivalentes |
| Inadimplência | Eventos de falha de cobrança nativos | Nativo | Nativo | Equivalentes — a REGRA de ação (suspender quando?) é decisão comercial, não técnica |
| Cancelamento | API nativa | API nativa | API nativa | Equivalentes |
| Upgrade/downgrade | Suporta troca de plano com proration | Suporta | Suporta | Precisaria conectar com o `alterarPlano` já existente (hoje desconectado de billing) |
| Reconciliação | Dashboard + API de consulta | Dashboard + API | Dashboard + API | Nenhum rotina de reconciliação foi desenhada em nenhum dos três cenários — fica como trabalho futuro independente do provedor |
| Mercado brasileiro (documentação PT-BR, suporte local) | Documentação em inglês majoritariamente, suporte internacional | Documentação PT-BR, empresa brasileira | Documentação PT-BR, empresa brasileira | Relevante para velocidade de integração e suporte |
| Taxas | Competitivas internacionalmente, conversão de moeda se aplicável | Competitivas no Brasil | Competitivas no Brasil | Taxas exatas não verificadas nesta sessão (não consultado com credencial real) |

## Recomendação (técnica, não vinculante)

Entre os critérios técnicos avaliados, um provedor brasileiro com suporte nativo a Pix (Pagar.me ou Iugu) parece mais adequado ao perfil de cliente deste produto (imobiliárias brasileiras) do que Stripe, cuja força é mercado internacional e cartão — mas esta é uma recomendação técnica, não uma decisão final: taxas reais, suporte comercial e termos contratuais não foram avaliados nesta sessão.

## Nenhuma escolha automática, nenhuma integração real

Confirmado — nenhum provedor foi escolhido, nenhuma integração foi feita, nenhuma cobrança foi gerada.

---

## DECISÃO COMERCIAL 127-B1 — PROVEDOR DE BILLING

**Alternativas**: Stripe, Pagar.me, Iugu (ou outro não avaliado).

**Recomendação técnica**: Pagar.me ou Iugu, pela cobertura nativa de Pix e documentação/suporte em português — **sem ativação**.

**Decisão necessária do proprietário**: qual provedor contratar, considerando taxas reais (não avaliadas aqui), termos contratuais e relacionamento comercial — critérios fora do alcance desta sessão.
