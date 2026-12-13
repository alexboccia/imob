# 05 — Billing: decisões pendentes

## Arquitetura revisada, sem alteração

`src/lib/billing/provider.ts` (Fase 122) — contrato `BillingProvider`, tabela pura de transições (`proximoEstadoAssinatura`), `ProvedorDeCobrancaNaoConfigurado`. Confirmado: zero call site (`grep -rn "billing/provider" src/app` sem resultado), zero SDK de pagamento instalado.

## Matriz de decisões — indispensáveis vs. posteriores

| Decisão | Indispensável para o lançamento (modelo vendas assistidas atual)? | Indispensável para autoatendimento pago futuro? |
|---|---|---|
| Provedor de pagamento | Não | **Sim** |
| Cobrança mensal (ciclo, data de corte) | Não | **Sim** |
| Meios de pagamento (cartão, boleto, Pix) | Não | **Sim** |
| Renovação | Não | **Sim** |
| Cancelamento self-service | Não | **Sim** |
| Inadimplência (prazo de carência, ação) | Não | **Sim** |
| Suspensão (automática ou manual) | Não — hoje é sempre manual pelo Super Admin | Depende da decisão de inadimplência |
| Reativação | Não | Depende |
| Upgrade/downgrade real (ligado a cobrança) | Não — `alterarPlano` já funciona sem cobrança | **Sim**, para refletir valor cobrado |
| Webhooks | Não | **Sim** |
| Reconciliação | Não | **Sim** |
| Política de reembolso | Não | **Sim** |

## Nenhuma escolha automática

Confirmado: nenhum provedor foi escolhido, nenhuma integração externa foi realizada, nenhuma cobrança foi criada, nenhum webhook foi executado ou simulado contra endpoint real.

## Conclusão

Billing não bloqueia o lançamento no modelo atual. Bloqueia qualquer evolução para cobrança recorrente self-service — a lista acima é exatamente o que precisa de decisão do proprietário antes de prosseguir com essa evolução, nenhuma delas técnica.
