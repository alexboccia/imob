# 01 — Diagnóstico da arquitetura (Fase 145-A)

Investigação feita por leitura direta do código antes de qualquer
implementação (sem suposições).

## Modelo de imóvel e proprietário

- `Property.ownerId` aponta para `Person` (mesma tabela de leads/
  clientes) — `PersonRole.OWNER` é só um rótulo, não a relação em si.
- **Não existe copropriedade**: `ownerId` é singular, nullable. Múltiplos
  proprietários exigiriam uma tabela de junção nova — fora do escopo
  desta fase.
- `Property.responsibleMemberId` identifica o corretor responsável
  direto no imóvel (dimensão independente de
  `PropertyInterest.responsibleMemberId`).

## Tokens de acesso público

`src/lib/acesso-token.ts` já tinha o mecanismo completo:
`gerarTokenAcesso`/`hashToken` (sha256, token bruto nunca persistido),
consumo atômico via `updateMany` com guarda `usedAt: null`. Reaproveitado
diretamente (não duplicado) em `src/lib/validacao-imovel/token.ts`.

## E-mail

`src/lib/email.ts` já resolvia remetente por organização
(`OrganizationEmailDomain`) e já bloqueava a organização Demo em
`enviarEmailContato`. **Nenhuma outra função fazia essa checagem
automaticamente** — cada função de envio precisa decidir por si (ver
`enviarEmailValidacaoImovel`, que replica a checagem).

## Automação/cron

**Não existe nenhuma infraestrutura de job periódico no projeto.** O
único "job" é o pre-deploy da DigitalOcean (`scripts/migrate-deploy.ts`,
roda `prisma migrate deploy` a cada deploy — nunca periodicamente). Não
há `.do/app.yaml` nem outro arquivo de configuração de deploy
versionado — a configuração do App Platform vive só no painel.

## Domínios personalizados

`src/lib/platform/organization-domain.ts` (`buscarHostnameCustomAtivo`)
+ `src/lib/compartilhar-imovel.ts` (`urlCanonicaDoImovel`) já resolviam
domínio próprio vs. subdomínio padrão. Replicado para
`urlPublicaValidacaoImovel`.

**Achado de arquitetura crítico**: rotas públicas por organização
precisam morar em `src/app/[orgSlug]/...`, NUNCA soltas na raiz —
`src/lib/rotas-publicas.ts` descobre automaticamente qualquer pasta com
`page.tsx` sob `[orgSlug]/` e gera os rewrites de build-time para a
organização padrão (subdomínio compartilhado); uma rota solta na raiz
só funcionaria para organizações com domínio próprio, nunca para quem
usa o subdomínio compartilhado. A rota
`/[orgSlug]/validar-imovel/[token]` foi colocada no lugar certo por
este motivo, e `validar-imovel` foi adicionado a `SLUGS_RESERVADOS`
(`src/lib/platform/reserved-words.ts`) — confirmado pelo teste de
paridade existente.

## ActivityLog

`src/lib/activity-log.ts` já tinha `logActivity`/`diffAuditavel`
prontos, reaproveitados sem alteração.

## Menu e permissões

`src/app/app/layout.tsx` (lista `TODOS_NAV_LINKS`) e
`src/lib/authorization.ts` (`PAPEIS_GESTAO_CATALOGOS`,
`PAPEIS_GESTAO_CONFIGURACOES`) já tinham os mecanismos necessários —
nenhuma permissão nova foi criada.

## DataTable

`src/components/admin/data-table/DataTable.tsx` +
`FiltroDropdown`/`PeriodoFiltro` (padrão visto em `/app/auditoria`) já
cobriam listagem paginada e filtrada — reaproveitados diretamente.

## Conclusão

Nenhum cadastro paralelo foi criado. A única infraestrutura
genuinamente nova é o par de models `PropertyValidationBatch`/
`PropertyValidationRequest` e o processamento de automação em si — tudo
o mais reaproveita mecanismos existentes.
