# 02 — Segurança multi-tenant

## Veredito resumido

**Nenhuma falha de segurança cross-tenant comprovada por código ou call-site real foi encontrada.** Há um gap estrutural real (AUD-121-001) — risco de manutenção futura, não exploração comprovada hoje.

## Mecanismo de isolamento

`src/lib/prisma.ts:19-144` — extensão Prisma (`$allModels.$allOperations`) injeta `organizationId` automaticamente em `where`/`data` para os modelos listados em `TENANT_SCOPED_MODELS` (24 modelos: Person, PropertyInterest, Property, Media, Interaction, ScheduledActivity, OrganizationSettings, OrganizationBranding, ActivityLog, Notification, Subscription, Invoice, etc.). O fallback via `AsyncLocalStorage` é deliberadamente não confiável por desenho — o próprio comentário do código admite que o contexto se perde mesmo em creates simples — e por isso `resolverOrganizationId()` **lança erro (fail-closed)** se nenhum `organizationId` explícito foi passado. Nunca vaza dado; na pior hipótese, quebra a operação.

## AUD-121-001 — Modelos fora da guarda automática

6 modelos de dados de tenant comuns têm `organizationId` mas não estão em `TENANT_SCOPED_MODELS`: `Development`, `PropertyAnalyticsEvent`, `PropertyInterestOffer`, `PropertyInterestParticipant`, `PropertyInterestParticipantPayment`, `PropertyPresentationMaterial`. Todos os call sites reais auditados (`empreendimentos/actions.ts`, `empreendimento-consultas.ts`, `imoveis/actions.ts`, `analytics-tracking.ts`, `analytics-comercial.ts`) passam `organizationId` manualmente e corretamente — nenhum IDOR comprovado hoje. O risco é que um novo call site futuro, sem essa disciplina, roda sem erro e sem escopo. Recomendação: adicionar os 6 à lista (ver `14-REGISTRO-DE-ACHADOS.md`).

## Uso de `prismaPlatform` (bypass deliberado)

4 arquivos usam o cliente sem tenant-scoping, todos em `src/app/platform/**`, todos após `requirePlatformOperator()`:
- `platform/page.tsx` (dashboard, contagem global) — legítimo.
- `organizations/[id]/actions.ts` (troca de plano/trial de uma organização específica) — legítimo.
- `storage-cleanup/actions.ts` (opera sobre `PlatformStorageCleanupTask`, modelo exclusivo de plataforma) — legítimo.
- `storage-cleanup/legacy-e-orfaos-actions.ts` (inventário de órfãos cruzando todas as organizações, por natureza cross-tenant) — legítimo, com comentário explícito no código justificando o bypass.

**Nenhum uso acidental ou fora de contexto de `prismaPlatform` foi encontrado.**

## IDOR em rotas dinâmicas `[id]`

Auditadas todas as rotas `src/app/app/**/[id]/**` e `src/app/platform/**/[id]/**`. Todo call site de tenant comum inclui `organizationId` explicitamente no `where` (clientes, imóveis, usuários). Rotas de `/platform` operam sobre modelos não-tenant-scoped por desenho (Organization, Plan), o que é correto — acesso cross-organização é o próprio propósito dessas telas, protegido por `requirePlatformOperator()`.

## Mídia / Upload / R2

- Chave de objeto sempre `${organizationId}/${pasta}/${uuid}.${ext}` — `organizationId` vem da sessão, nunca do cliente (`src/app/api/admin/upload/route.ts`).
- `validarUrlMidiaOrganizacao` (`src/lib/branding/favicon-url.ts:36-62`) compara `origin` exato (não `startsWith` ingênuo — proteção documentada contra `https://pub-xxx.r2.dev.attacker.com`) e exige prefixo `{organizationId}/{pasta}/` + padrão UUID.
- `removerObjetosR2` (`src/lib/r2-media.ts:106-135`) filtra toda URL contra o prefixo da organização antes de converter em chave de DELETE — URLs fora do prefixo são silenciosamente descartadas, nunca enviadas ao SDK.

**Nenhum caminho encontrado onde uma organização possa ler ou remover objeto de outra.**

## Super Admin vs. admin de organização

`requirePlatformOperator()` revalida `active: true` no banco a cada chamada. Das 20 páginas/actions de `/platform/**`, as que não chamam a função diretamente (login, leitura de config de suporte) estão protegidas pela camada do layout (`src/app/platform/layout.tsx`), que roda antes de qualquer página filha em Server Components — e o proxy já redireciona requisições sem JWT válido antes disso. Separação consistentemente aplicada.

## CRM — segunda fronteira dentro do tenant

`src/lib/escopo-comercial.ts` implementa uma camada adicional (visão ORGANIZACAO vs. MEMBRO) com helpers que sempre exigem `organizationId` explícito. Todas as operações de escrita/exclusão auditadas em `clientes/actions.ts` (>3000 linhas) incluem `organizationId` no `where`. Ponto de atenção separado (não é falha de isolamento multi-tenant, é segregação intra-tenant): ver AUD-121-010 — qualquer membro com módulo CRM vê todas as negociações da organização, independente de papel.

## Conclusão

A disciplina de "organizationId sempre explícito" é aplicada de forma consistente e documentada em quase todo ponto sensível do código auditado. O único gap estrutural real é a lista incompleta de `TENANT_SCOPED_MODELS` (AUD-121-001) — recomendado antes do lançamento por ser risco de manutenção contínua em código que já lida com dados sensíveis (comissões, pagamentos), não por exploração comprovada.
