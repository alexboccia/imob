# 06 — Upgrade e downgrade

## Arquitetura auditada

`alterarPlano` (`src/app/platform/organizations/[id]/actions.ts`) — único ponto de troca de plano, restrito a Super Admin. Já revisado em profundidade pela Fase 121 (auditoria) e extensamente testado desde antes da Fase 122 (`tests/integration/platform-plans.test.ts`, descoberto nesta fase já ter 37 testes cobrindo o mecanismo, incluindo upgrade/downgrade, preservação de dados, overrides, auditoria e trial).

## Verificações pedidas pelo briefing

| Item | Resultado |
|---|---|
| Preservação de dados | Confirmado — teste "AF" (STARTER→BASIC preserva Organization/dados) |
| Controle de permissões | Confirmado — teste "V" (sem sessão, recusado) |
| Aplicação de limites | Confirmado — guard de downgrade bloqueia quando uso > novo limite |
| Compatibilidade com organizações existentes | Confirmado — troca nunca apaga nem recria a Organization, só `planId` |
| Auditoria de alterações | Confirmado — `PLAN_UPDATED`/audit log gravado em toda troca |
| Integridade das assinaturas | Confirmado — testes "T9"-"T13" (Subscription de trial nunca duplicada, nunca reiniciada por engano) |

## Lacuna de cobertura encontrada e corrigida nesta fase

O guard de downgrade (`FEATURES_GUARD_DOWNGRADE = ["PROPERTIES", "USERS", "CRM_CLIENTS"]`) só tinha teste dedicado para `PROPERTIES` — `USERS` e `CRM_CLIENTS` passavam pelo mesmo código, mas nunca tinham sido provados individualmente. Adicionados 2 testes (`AI2`, `AI3`) confirmando o bloqueio também para esses dois. 39/39 testes aprovados após a adição.

## Nenhuma política financeira implementada

Confirmado — nenhuma mudança real de assinatura foi executada por esta fase, nenhum dado foi excluído em nenhum teste de downgrade (os testes usam bancos de teste descartáveis, nunca produção).

## Conclusão

O mecanismo de upgrade/downgrade já estava correto e bem testado antes desta fase. A única ação necessária foi fechar uma lacuna real de cobertura (2 de 3 features do guard nunca tinham teste dedicado), sem nenhuma mudança de comportamento.
