# 07 — Preparação da cobrança recorrente

## Estado herdado da Fase 122, revisado

`src/lib/billing/provider.ts`: contrato `BillingProvider`, tabela pura de transições (`proximoEstadoAssinatura`), `ProvedorDeCobrancaNaoConfigurado` (lança em todo método). Zero call site, zero SDK. Revisado item a item nesta fase:

| Item | Estado |
|---|---|
| Contratos | `BillingProvider` — `criarAssinatura`, `cancelarAssinatura`, `interpretarWebhook` |
| Estados | `SubscriptionStatus` (TRIALING/ACTIVE/PAST_DUE/CANCELED), já suficiente para os cenários abaixo |
| Persistência | `Subscription`/`Invoice`/`Payment`/`BillingEvent` já existem, com `externalId` pronto para referência de provedor |
| Idempotência | Contrato exige `idempotencyKey` em toda escrita e em todo webhook interpretado — nunca implementada de ponta a ponta (não há provedor) |
| Segurança | Nenhum segredo de provedor existe no projeto — nada a vazar |
| Associação com organizações | Todo método recebe `organizationId` explícito |
| Eventos | `BillingEvent` (schema) + `EventoCicloVidaAssinatura` (tipos) |
| Tratamento de falhas | `proximoEstadoAssinatura("ACTIVE", "PAGAMENTO_FALHOU")` → `PAST_DUE`, modelado; nenhuma ação automática disparada por esse estado |

## Prontidão para integração futura — avaliação técnica

| Cenário | Modelado na arquitetura? | Observação |
|---|---|---|
| Criação de assinatura | Sim | `criarAssinatura(organizationId, planId, idempotencyKey)` |
| Renovação | Parcial | Não há evento dedicado — seria um novo `PAGAMENTO_CONFIRMADO` sobre uma assinatura já `ACTIVE`, já suportado pela tabela de transições (no-op, estado não muda) |
| Pagamento confirmado | Sim | `PAGAMENTO_CONFIRMADO` |
| Pagamento recusado | Sim | `PAGAMENTO_FALHOU` → `PAST_DUE` |
| Cancelamento | Sim | `CANCELAMENTO_SOLICITADO`/`CANCELAMENTO_EFETIVADO` |
| Reativação | Sim | `REATIVACAO_SOLICITADA` |
| Upgrade/downgrade | Parcial | Eventos existem (`UPGRADE_SOLICITADO`/`DOWNGRADE_SOLICITADO`), mas a integração com o guard de `alterarPlano` (`06-UPGRADE-DOWNGRADE.md`) nunca foi desenhada — são dois mecanismos hoje desconectados |
| Webhooks | Sim (contrato) | `interpretarWebhook(payload)` — formato real dependeria do provedor escolhido |
| Reconciliação | Não modelado | Nenhuma rotina de comparação periódica entre o provedor e o estado local existe ou foi desenhada |
| Auditoria | Parcial | `BillingEvent` existe como tabela, mas nenhum código grava nele ainda — não conectado ao `logPlatformActivity`/`logActivity` já usados no resto do produto |

## Matriz de decisões necessárias para ativação do billing

| Decisão | Responsável | Bloqueia o quê |
|---|---|---|
| Escolha do provedor (Stripe, Pagar.me, Iugu, outro) | Proprietário/comercial | Toda implementação real do `BillingProvider` |
| Moeda/valores finais por plano | Proprietário/comercial | Criação de produtos/preços no provedor |
| Política de inadimplência (prazo de carência, suspensão automática ou manual) | Proprietário/comercial | Uso real do estado `PAST_DUE` |
| Período de teste gratuito (duração, quais planos) | Proprietário/comercial | Hoje `STARTER` já tem trial de 14 dias fixo no código — qualquer mudança é decisão de negócio |
| Política de reembolso | Proprietário/comercial | Fluxo de cancelamento com reembolso parcial/total |
| Direitos de assinaturas existentes na migração para billing real | Proprietário/comercial | Organizações já ativas hoje sem nenhuma assinatura real — precisa de uma decisão de "o que acontece com quem já está usando" |
| Conexão entre upgrade/downgrade (`alterarPlano`) e o provedor real | Arquitetura (técnica, mas depende da decisão de provedor primeiro) | Troca de plano hoje não aciona nenhuma cobrança — continuaria assim até essa decisão |

## Restrições respeitadas

Nenhum provedor foi escolhido ou integrado. Nenhuma cobrança real foi criada. Nenhum webhook externo foi executado (nem simulado contra um endpoint real). Nenhuma suspensão automática foi implementada. Nenhuma regra financeira foi inventada.

## Conclusão

A arquitetura de billing está tecnicamente pronta para receber uma integração, com os contratos, estados e persistência corretos — mas **não deve ser apresentada como "o SaaS está pronto para receber pagamentos"**: faltam decisões comerciais essenciais (provedor, inadimplência, reembolso) e conexões não desenhadas (reconciliação, upgrade/downgrade real).
