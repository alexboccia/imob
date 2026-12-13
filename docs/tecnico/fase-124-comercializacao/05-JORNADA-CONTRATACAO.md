# 05 — Jornada de contratação

## Jornada mapeada vs. real

Visitante → Escolha do plano → Cadastro → Organização → Administrador → Primeiro acesso → Assinatura.

| Etapa | Existe? | Observação |
|---|---|---|
| Visitante | — | Site institucional (`/sistema-imobiliario`), sem preços |
| Escolha do plano | **Não, no self-service** | `/cadastro` não oferece escolha — plano sempre STARTER (confirmado novamente nesta fase) |
| Cadastro | Sim | `/cadastro` + `/cadastro/[token]` (confirmação de e-mail) |
| Organização | Sim | `bootstrapOrganizacao()`, compartilhado entre self-service e Super Admin |
| Administrador | Sim | Papel OWNER sempre derivado no servidor |
| Primeiro acesso | Sim | Sem senha temporária em texto claro, confirmado de novo |
| Assinatura | **Parcial** | `/app/assinatura` é só informativa — nenhuma contratação real dentro do produto |

## Correções técnicas investigadas nesta fase

Revisados novamente (não apenas relidos da Fase 121): formulários, validação (`Zod`), criação de organização, primeiro acesso, permissões, tratamento de erros, redirecionamentos, mensagens, segurança. **Nenhum bug técnico novo encontrado** — o fluxo já estava correto desde a Fase 121/122 (ver `docs/tecnico/auditorias/fase-121-prontidao-lancamento/10-ONBOARDING.md`, `docs/tecnico/fase-122-correcoes/10-ONBOARDING.md`).

## Nenhuma contratação fictícia foi criada

Confirmado — nenhuma cobrança foi ativada, nenhuma assinatura paga foi concedida automaticamente, nenhuma regra de trial foi presumida ou alterada.

## Dependência de provedor de pagamento

A contratação real (escolha de plano pago, cobrança recorrente) depende da arquitetura de billing (`07-BILLING.md`), que está preparada mas não integrada. Esta etapa permanece registrada como pendente — a jornada hoje é, de fato, "vendas assistidas": a organização nasce com STARTER (self-service) ou com o plano que o Super Admin escolher manualmente (vendas), nunca por autoatendimento pago.

## Conclusão

A jornada de contratação é tecnicamente consistente com o modelo de negócio atual (vendas assistidas). O único item ausente — escolha de plano/pagamento self-service — depende inteiramente de decisões comerciais e de um provedor de pagamento, nenhum dos dois aprovado. Nenhuma simulação foi criada para preencher essa lacuna.
