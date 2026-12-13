# 09 — Arquitetura de cobrança recorrente

Mapeado para: **AUD-121-017** (status: **arquitetura preparada, nenhuma integração real**).

## Investigação feita antes de desenhar

Confirmado (de novo, independentemente da auditoria da Fase 121) que não há nenhuma referência a Stripe ou qualquer gateway de pagamento em `src/`, `prisma/` ou `package.json`. Os modelos `Subscription`/`Invoice`/`Payment`/`BillingEvent` já existem no schema, com os enums `SubscriptionStatus` (TRIALING/ACTIVE/PAST_DUE/CANCELED), `InvoiceStatus` e `PaymentStatus` já cobrindo os estados típicos de um ciclo de cobrança recorrente, incluindo inadimplência (`PAST_DUE`) — mas usados hoje só para trial e troca manual de plano pelo Super Admin.

## O que foi criado

`src/lib/billing/provider.ts` — puramente arquitetural, zero I/O, zero chamada a qualquer SDK:

1. **`BillingProvider`** — interface que uma integração futura (Stripe, Pagar.me, Iugu, o que for aprovado) implementaria: `criarAssinatura`, `cancelarAssinatura`, `interpretarWebhook`. O resto do produto chamaria só esta interface, nunca o SDK do provedor diretamente — mesmo princípio de desacoplamento já usado em `prismaPlatform` (uma via de escape explícita, nunca espalhada).
2. **Idempotência e webhooks**: o contrato exige uma `idempotencyKey` em toda operação de escrita e devolve uma `idempotencyKey` de todo webhook interpretado — preparado para que uma integração real nunca processe o mesmo evento duas vezes (reenvio de webhook é comportamento padrão de qualquer provedor).
3. **`proximoEstadoAssinatura()`** — função pura que modela quais transições de `SubscriptionStatus` fazem sentido (ex.: `TRIALING` + pagamento confirmado → `ACTIVE`; `ACTIVE` + pagamento falhou → `PAST_DUE`), sem nenhuma regra de tempo (prazo de carência, grace period) — essas são decisão comercial, não arquitetura, e não foram aprovadas.
4. **`ProvedorDeCobrancaNaoConfigurado`** — implementação que **lança** em todo método, de propósito: a ausência de integração real precisa ser um erro alto para qualquer código futuro que tentar usá-la antes de uma integração ser aprovada, nunca um sucesso simulado ou um retorno vazio que mascare a ausência.

## Garantias de que nada mudou de comportamento

- **Zero call sites**: `grep -rn "billing/provider" src/app` não encontra nenhuma Server Action, rota ou página chamando este arquivo — ele existe, mas não está conectado a nada ainda.
- **Nenhum processamento de pagamento, nenhuma cobrança criada, nenhum cliente cadastrado em serviço externo** — não há nenhum código que faça isso neste arquivo nem em lugar nenhum do projeto.
- **Nenhuma suspensão automática por inadimplência** — `proximoEstadoAssinatura()` é só uma tabela de consulta pura; nada no produto a chama para decidir ou executar uma suspensão.
- **Stripe não foi presumido como aprovado** — o contrato é neutro a provedor; nenhum SDK foi instalado, nenhuma referência a um provedor específico existe no código.

## Testes

7 testes unitários (`src/lib/billing/provider.test.ts`), todos aprovados: 6 cobrindo transições legítimas/ilegítimas da tabela pura, 1 confirmando que o provedor "não configurado" lança em todos os métodos (nunca simula sucesso).
