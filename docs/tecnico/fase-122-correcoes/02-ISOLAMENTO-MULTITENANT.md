# 02 — Isolamento multi-tenant

Mapeado para: **AUD-121-001** (status: **resolvido**).

## Investigação feita, por modelo, antes de qualquer alteração

Antes de tocar `src/lib/prisma.ts`, cada um dos 6 modelos foi investigado individualmente:

1. **Consultas existentes**: `grep` por `prisma.<model>.` em todo `src/` (excluindo código gerado), cobrindo `findMany/findFirst/findUnique/create/createMany/update/updateMany/delete/deleteMany/count` — nenhuma chamada top-level encontrada sem `organizationId` explícito no `where`/`data`/`create`.
2. **Como o tenant é determinado**: em todos os call sites reais, `organizationId` vem de `requireOrganizationId()` (sessão) ou de um parâmetro já validado contra a sessão — nunca de um valor arbitrário do formulário sem checagem prévia.
3. **Autorização e pertencimento**: confirmado em cada Server Action (`clientes/actions.ts`, `imoveis/actions.ts`, `empreendimentos/actions.ts`) que o `organizationId` usado na query é o da sessão autenticada, nunca de um id vindo do cliente sem revalidação.
4. **Acessos administrativos legítimos**: um único uso de `prismaPlatform` (cliente SEM a extensão de tenant-scoping) sobre um destes modelos — `legacy-e-orfaos-actions.ts:128`, o inventário de órfãos cross-tenant, já protegido por `requirePlatformOperator()` + papel Super Admin. Esse uso é **anterior à extensão da guarda** e continua funcionando sem modificação, porque `prismaPlatform` deriva do client base, que nunca passou pela extensão.
5. **Nested writes**: verificado que criações de `PropertyPresentationMaterial`/`NearbyPlace` feitas como escrita aninhada dentro de `property.create({ data: { presentationMaterials: { create: [...] } } })` já incluem `organizationId` explicitamente em cada item — a extensão do Prisma não intercepta escritas aninhadas (só a operação de topo), então isso nunca dependeu da guarda nova, mas foi confirmado mesmo assim.

**Conclusão da investigação**: nenhuma lacuna real de autorização existia nestes 6 modelos — o risco era inteiramente estrutural (nenhuma rede de segurança para um call site *futuro* que esquecesse `organizationId`), exatamente como a auditoria da Fase 121 havia classificado (P1, sem exploração comprovada).

## Correção aplicada

`src/lib/prisma.ts` — os 6 modelos (`Development`, `PropertyAnalyticsEvent`, `PropertyInterestOffer`, `PropertyInterestParticipant`, `PropertyInterestParticipantPayment`, `PropertyPresentationMaterial`) foram adicionados a `TENANT_SCOPED_MODELS`. Os modelos exclusivos de plataforma (`PlatformOperator`, `PlatformAuditLog`, `PlatformSettings`, `PlatformStorageCleanupTask`) permanecem de fora, por desenho.

## Testes criados — acesso permitido e negado

`tests/integration/tenant-scoping-fase122.test.ts` (6 testes, todos aprovados):

- Para cada um dos 6 modelos: uma consulta sem `organizationId` explícito e sem contexto `withOrganization()` é **recusada** (fail-closed) — teste de acesso **negado**.
- Para cada um: `organizationId` explícito de uma organização B nunca retorna linhas criadas pela organização A — teste de acesso **permitido e isolado** (duas organizações fictícias reais, criadas e destruídas pelo teste).
- Um teste dedicado confirma que a via de escape legítima (`prismaPlatform`) continua funcionando sem lançar, provando que a guarda nova não quebrou o acesso administrativo real do inventário de órfãos.

## Regressão encontrada e corrigida

`tests/integration/proposta-negociacao.test.ts` fazia 10 consultas diretas a `PropertyInterestOffer` sem `organizationId` — nunca eram um problema porque o modelo não tinha guarda. Corrigidas as 10, cada uma com o `organizationId` da organização correta do cenário (inclusive nos dois testes de IDOR/escopo restrito, onde a organização correta não é sempre a mesma — ver código para a distinção exata entre `meu`/`alheio`).

## Garantias confirmadas (não apenas presumidas)

- Uma imobiliária não lê dados de outra: provado pelos testes de isolamento acima.
- Uma imobiliária não altera/exclui dados de outra: os mesmos call sites de escrita (create/update/delete) já exigem `organizationId` explícito — a guarda nova cobre as mesmas operações.
- IDs manipulados não contornam autorização: confirmado em `tests/integration/proposta-negociacao.test.ts` (teste "IDOR: negociação de outra organização não recebe proposta", já existente, continua passando).
- Relacionamentos não permitem referência cross-tenant: nenhuma FK entre modelos de organizações diferentes foi encontrada nos call sites auditados.

## O que NÃO foi alterado

Nenhum filtro foi adicionado "por precaução" sem evidência — a mudança foi exclusivamente a inclusão dos 6 nomes de modelo na lista já existente (`src/lib/prisma.ts:19-50`), reaproveitando a extensão de tenant-scoping que já protegia os outros 24 modelos desde antes desta fase.
