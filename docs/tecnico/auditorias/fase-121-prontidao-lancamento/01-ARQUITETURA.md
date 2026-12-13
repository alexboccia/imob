# 01 — Arquitetura

## Visão geral

Três áreas paralelas no App Router: `/app/**` (tenant, identidade `OrganizationMember`), `/platform/**` (Super Admin, identidade `PlatformOperator`) e `/[orgSlug]/**` (site público). Cada área tem instância Auth.js própria (`src/lib/auth.config.ts` vs `src/lib/platform/auth.config.ts`) com secret, cookie e prefixo de rate-limit separados — uma sessão nunca vaza para a outra área, e rotacionar um secret não invalida o outro.

**Nota de ambiente**: este projeto não usa `middleware.ts` — o arquivo equivalente é `src/proxy.ts` (`export default proxy`, `config.matcher`), confirmando a nota do `AGENTS.md` sobre mudanças estruturais no Next.js desta versão.

## Camadas

- **Proxy/roteamento** (`src/proxy.ts:120-142`): dispatcha por pathname para `appMiddleware`/`platformMiddleware` (edge-safe, só leem JWT). Fora de `/app`/`/platform`, resolve tenant por `Host` header (`resolverTenantPorHost`), deliberadamente nunca por `X-Forwarded-Host` (spoofável) — comentário no código assinala que essa resolução **ainda não foi validada contra domínio customizado real em produção** (AUD-121-011).
- **Autenticação/autorização**: `requireOrganizationId()`/`requirePlatformOperator()` são os dois funis únicos de autorização — não encontrada duplicação de lógica. `requirePlatformOperator()` revalida `PlatformOperator.active` no banco a cada chamada, nunca confia só no JWT.
- **Prisma**: `src/lib/prisma.ts:84` usa `PrismaPg` (driver adapter), pool único compartilhado entre `prisma` e `prismaPlatform` (`prismaPlatform` deriva do mesmo `base`).
- **Observabilidade**: `src/lib/logger.ts` — logging estruturado em JSON + envio seletivo ao Sentry só em nível `error`, com allowlist explícita de campos (nunca o contexto livre, proteção deliberada contra vazar PII).
- **Configuração de ambiente**: `.env.example` (92 linhas) documenta todos os segredos necessários — banco, R2, Resend, Upstash, Sentry, domínios customizados.

## Dependências externas opcionais, todas fail-open por desenho

Upstash Redis (rate limiting), Resend (e-mail) e Sentry são todos opcionais com fail-open explícito no código — se as variáveis não estiverem configuradas, a funcionalidade correspondente simplesmente desativa (com `logger.warn`), sem derrubar o sistema. Isso é uma decisão de design correta para resiliência, mas tem uma consequência real de prontidão: **se o Upstash não estiver configurado em produção hoje, não há rate limiting ativo em nenhuma rota** (AUD-121-007) — item de checklist, não de código.

## Acoplamentos, duplicações e riscos de manutenção

- Nenhuma duplicação de lógica de autorização encontrada entre `/app` e `/platform` — cada área tem seu próprio funil, mas o padrão (revalidar no banco, nunca confiar só no JWT) é consistente entre as duas.
- Divergência real encontrada: dois conjuntos de valores comerciais "oficiais" coexistem no código (`prisma/seed.ts` vs `scripts/reconciliar-planos-p9.ts`) — ver `04-PLANOS-COMERCIAIS.md` e AUD-121-005.
- O catálogo de módulos comerciais (`Module`/`PlanModule`) tem 17 entradas, mas só 4 são lidas por algum código real (`hasModule`) — as outras 13 são estruturas de dados sem efeito (AUD-121-003).

## Capacidade de atender múltiplas imobiliárias simultaneamente

A arquitetura de isolamento (ver `02-SEGURANCA-MULTITENANT.md`) é consistente e bem documentada inline em praticamente todo ponto sensível. Não foram encontrados riscos de desempenho específicos de multi-tenant nas telas de alto volume auditadas (listagens de imóveis/clientes usam paginação real, `skip`/`take`, `select` explícito). O único ponto de atenção de performance é uma consulta sem paginação na ferramenta administrativa de inventário de órfãos (`legacy-e-orfaos-actions.ts:127-128`) — aceitável para uma ferramenta de baixa frequência operada por Super Admin, mas vale nota caso o catálogo de mídia cresça substancialmente.

## Limitação desta auditoria

Não foi possível confirmar com profundidade total se o lado `/app` possui um equivalente de revalidação de `OrganizationMember.active`/`User.active` no banco a cada chamada, com o mesmo rigor documentado para `requirePlatformOperator()` — os comentários do código citam essa função como existente em `src/lib/tenant.ts`, mas uma leitura linha a linha completa desse arquivo específico não foi registrada nos relatórios dos agentes de pesquisa. Recomenda-se confirmação direta antes do lançamento.
