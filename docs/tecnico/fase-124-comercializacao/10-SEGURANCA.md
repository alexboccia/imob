# 10 — Segurança (isolamento multi-tenant)

## Toda funcionalidade nova desta fase respeita o padrão estabelecido

| Funcionalidade nova | `organizationId` explícito | Autorização | Isolamento de leitura | Isolamento de escrita |
|---|---|---|---|---|
| Interface de comissão (`comissao-actions.ts`, reutilizada; `ComissaoConfiguracaoForm.tsx`, novo) | Sim — `requireOrganizationId()` na action | `PAPEIS_GESTAO_CONFIGURACOES` | Confirmado por teste E2E (ORG_A não vê valor de ORG_B) | Confirmado — `organizationSettings.upsert({ where: { organizationId } })` |
| Testes de downgrade por USERS/CRM_CLIENTS (novos) | Sim | N/A (são testes) | N/A | N/A |

## Nenhum guard foi enfraquecido

Confirmado por `git diff` desta fase: a única alteração em código de produção (fora de testes) foi a adição do componente/página de comissão, que **reutiliza** a Server Action já existente e homologada na Fase 122/123 (`salvarComissaoPadrao`/`buscarComissaoPadrao`), sem nenhuma modificação na própria action. Nenhuma checagem de `organizationId`, permissão ou tenant-scoping foi tocada.

## Tentativas de acesso cruzado — testadas

- `tests/e2e/configuracoes.spec.ts` (novo): login como ORG_A, configura comissão; login como ORG_B (`entrarComo`, troca de sessão dentro do mesmo teste); confirma que o campo não mostra o valor de ORG_A.
- Suíte completa de isolamento multi-tenant (Fases 122/123, 6+9+15 testes dedicados) revalidada nesta fase sem alteração — todos aprovados.

## Correções das Fases 122/123 — preservadas

Confirmado por `git diff` que `src/lib/prisma.ts` (6 modelos em `TENANT_SCOPED_MODELS`), `src/app/app/pipeline/page.tsx` (gate duplo) e os cleanups escopados de `storage-cleanup.test.ts`/`organization-delecao.test.ts` permanecem exatamente como a Fase 123 os deixou — nenhuma linha revertida.

## Achado de produto registrado, não corrigido (não é uma falha de isolamento multi-tenant)

O gap de `verificarLimiteUsuarios` não ser checado em `definirSenhaConvite` (`03-PLANOS-E-LIMITES.md`) é uma lacuna de **enforcement de limite comercial**, não de **isolamento entre organizações** — uma organização continua, em todos os cenários testados, só vendo e alterando os próprios dados. Classificado corretamente como item de `12-DECISOES-PENDENTES.md`, não de segurança multi-tenant.

## Veredito

Nenhuma falha de isolamento multi-tenant foi introduzida ou encontrada nesta fase. Todas as proteções das fases anteriores permanecem intactas e revalidadas.
