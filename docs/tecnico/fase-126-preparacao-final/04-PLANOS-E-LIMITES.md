# 04 — Planos e limites

## Preservação confirmada

BASICO, PRO e PREMIUM preservados. Preços/limites propostos (R$99/199/349; 150/500/1500 etc.) **não foram ativados** — `src/lib/plan-catalog.ts` continua com os valores reais vigentes.

## Inconsistência técnica real encontrada e corrigida nesta fase

Uma terceira cópia divergente dos valores do STARTER (`scripts/bootstrap-starter-p9.ts`) — ver `02-CORRECOES-TECNICAS.md`. Consolidada na mesma fonte única já usada por `seed.ts` e `reconciliar-planos-p9.ts`.

## Nenhuma outra duplicação encontrada

Busca repetida (`grep` por `priceMonthlyCents`/`modulosHabilitados` em todo o projeto) não encontrou nenhum quarto literal de valores de plano.

## Falhas de validação

Nenhuma nova encontrada. Os 4 limites editáveis (PROPERTIES/USERS/PHOTOS_PER_PROPERTY/CRM_CLIENTS) continuam aplicados no backend, com o guard de downgrade agora provado para os 3 (Fase 124).

## Nenhum preço/limite comercial foi ativado

Confirmado — `plan-catalog.ts` não foi alterado nesta fase, só consumido por mais um script.

## Nenhum dado de cliente foi excluído por alteração de plano

Confirmado — `alterarPlano` continua apenas recusando a troca quando o uso excede o novo limite, nunca apagando dado.
