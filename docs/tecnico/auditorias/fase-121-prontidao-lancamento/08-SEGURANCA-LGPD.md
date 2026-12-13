# 08 — Segurança e LGPD

## Autenticação e sessões

NextAuth (Auth.js v5), Credentials + bcryptjs, duas instâncias totalmente separadas para `/app` e `/platform` (secrets, cookies e rate-limit prefixes distintos — rotacionar um nunca invalida o outro). Estratégia JWT (stateless, sem tabela de sessão). Cookies de plataforma definem explicitamente `httpOnly: true`, `sameSite: "lax"`, `secure` em produção. Cookies de `/app` usam os defaults do Auth.js v5 (não sobrescritos no código) — classificado como **não totalmente verificável** sem confirmar a versão exata instalada, embora seja o comportamento documentado da biblioteca.

Invalidação de sessão: `token.iat` comparado com `User.passwordChangedAt` — mecanismo stateless para revogar sessões JWT emitidas antes de uma troca de senha.

## Rate limiting

Implementado via Upstash Redis: login `/app` (5 tentativas/5min, bloqueio progressivo até 24h), login `/platform` (3 tentativas, mais restritivo — blast radius maior), upload (por usuário e por organização), formulários públicos, recuperação de senha, cadastro de imobiliária, analytics. **Fail-open confirmado por desenho**: se Upstash não estiver configurado, não há rate limiting ativo em nenhuma rota (AUD-121-007) — confirmar configuração em produção é item de checklist, não defeito de código.

## CSRF

Server Actions têm proteção nativa do Next.js. Rotas REST (`/api/admin/*`) dependem de `sameSite=lax` + sessão, sem token CSRF dedicado (AUD-121-009) — lacuna real, risco prático reduzido pelo `sameSite`. `/api/analytics/evento` usa checagem de `Origin` same-site como mitigação adicional.

## XSS

**Ausência confirmada**: nenhuma ocorrência real de `dangerouslySetInnerHTML`/`.innerHTML` em código fonte — as únicas duas ocorrências da string são comentários afirmando explicitamente a ausência.

## Injeção SQL

**Ausência confirmada**: nenhuma ocorrência de `$queryRawUnsafe`/`$executeRawUnsafe` fora do Prisma Client gerado. Todas as queries são parametrizadas via Prisma.

## Upload de arquivos

Allowlist estrita de MIME + magic bytes reais (não apenas extensão/MIME do cliente) + correspondência obrigatória entre extensão/MIME/assinatura. Chave do objeto sempre `{organizationId}/{pasta}/{uuid}.{ext}` — nome original nunca entra na chave. PDFs forçam `attachment` (nunca inline, mitigação contra PDF com JS embutido). Rate limit de upload por usuário/organização.

## Segredos

**Ausência confirmada de segredos hardcoded no código fonte** — único resultado de busca são credenciais triviais de `.env.test`/`.env.example` (claramente não-produção). **Fora do código**: a credencial de produção do Neon foi colada em chat duas vezes (2026-09-16 e 2026-10-13), registrada em memória persistente, rotação pendente por decisão explícita do proprietário, adiada para a etapa final de lançamento (AUD-121-016). Este é um risco de segurança real e ainda existente.

## Dados pessoais / LGPD

Dados armazenados: `Person` (nome, e-mail, telefone, CPF/CNPJ, notas), `User` (nome, e-mail, hash de senha bcrypt), `OrganizationMember` (contato operacional, perfil público opt-in explícito, nunca automático por papel).

Exclusão/retenção: `deletarOrganization` remove em cascata todos os dados pessoais vinculados à organização (Person, Member), mas **preserva `User`** (a conta de login, por design — pode pertencer a outra organização). Implementação cuidadosa de "direito ao esquecimento" por organização. **Não foi encontrado mecanismo equivalente para um titular individual (ex. um lead específico) solicitar exclusão dos próprios dados sem excluir a organização inteira** — ausência não totalmente confirmada, pode existir fora da profundidade desta auditoria.

E-mails via Resend: nenhum template contém senha; todos usam link de uso único com prazo (7 dias convites, 60 min reset, 24h cadastro); comentário explícito em cada um "nunca logar o link" em caso de falha. Tokens armazenados como SHA-256, nunca em texto bruto.

## APIs públicas sem autenticação

`/api/analytics/evento` (resposta sempre 202, nunca revela existência de recurso), `/api/imoveis/favoritos`/`comparar` (organização suspensa → lista vazia, não 404, evita oráculo), `/api/imoveis/sugestoes` (filtrado por organização+status), `/api/og-image/[...]` (escopado por visibilidade pública do imóvel), `/api/health` (conteúdo exato não verificado em profundidade — não verificável).

## Pendências de segurança para o lançamento

1. Rotação da credencial Neon exposta (AUD-121-016).
2. Confirmar Upstash configurado em produção (AUD-121-007).
3. Avaliar CSRF dedicado para rotas REST autenticadas sensíveis (AUD-121-009).
4. Confirmar mecanismo (ou ausência documentada) de exclusão individual de dados pessoais fora da exclusão de organização.
