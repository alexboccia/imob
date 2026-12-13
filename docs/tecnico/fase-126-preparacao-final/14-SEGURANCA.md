# 14 — Segurança

## Revalidação completa (pedida pela seção 5)

| Item | Resultado |
|---|---|
| Todos os modelos vinculados a organizações | `src/lib/prisma.ts` — 24 + 6 modelos na guarda, inalterado |
| Guards | `requireOrganizationId()`/`requirePlatformOperator()`, inalterados |
| APIs | Nenhuma rota nova nesta fase |
| Server Actions | `convidarUsuario`/`definirSenhaConvite` revisadas na correção do limite — `organizationId` sempre explícito, nenhuma regressão |
| Rotas | Nenhuma nova |
| Relacionamentos | Nenhuma alteração de FK |
| Uploads | Inalterado |
| Exclusões | `deletarOrganization` inalterado |
| Comissões | Inalterado desde a Fase 124 |
| CRM | Inalterado |
| Pipeline | Gate duplo preservado |
| Billing | Zero efeito externo, inalterado |
| Super Admin | `requirePlatformOperator()` revalida `active` a cada chamada, inalterado |

## Correção de segurança real desta fase

O fix do limite de usuários (`02-CORRECOES-TECNICAS.md`) tem uma dimensão de segurança/integridade: antes, uma organização podia terminar com mais usuários ativos do que seu plano autoriza, sem nenhuma autorização ter sido contornada entre organizações (nunca foi um problema de isolamento multi-tenant), mas violando a garantia de capacidade que o próprio plano promete. Corrigido.

## Nenhuma possibilidade comprovada de acesso cruzado

Confirmado — a suíte combinada de isolamento multi-tenant (Fases 122/123, revalidada nesta fase via `npm run test` completo) não encontrou nenhuma falha.

## Preservação de operações administrativas legítimas

Confirmado — `prismaPlatform`, usado pelo inventário de órfãos e pela gestão de organizações, continua funcionando sem alteração.

## Nenhum guard foi enfraquecido

Confirmado por `git diff` — a única alteração em lógica de autorização/limite foi a adição do check de limite na aceitação (mais rigoroso, nunca menos).
