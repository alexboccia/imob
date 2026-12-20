# 11 — Segurança multi-tenant

## Isolamento padrão

`PropertyValidationRequest` está em `TENANT_SCOPED_MODELS`
(`src/lib/prisma.ts`) — toda consulta precisa de `organizationId`
explícito no `where`/`data`, nunca confia só no contexto ambiente
(`withOrganization`, documentado como não confiável sozinho).

## A exceção deliberada: PropertyValidationBatch

**Fora** de `TENANT_SCOPED_MODELS` — mesma exceção de `InviteToken`/
`PasswordResetToken`/`SignupToken`/`PlatformPasswordResetToken`. Motivo:
a página pública do proprietário só tem o TOKEN em mãos; descobrir a
organização a partir do token é exatamente o que a consulta faz, então
exigir `organizationId` antes dela existir seria impossível.

### Por que isso não abre uma brecha

Todo acesso real a `PropertyValidationBatch` passa por
`verificarTokenValidacao` (filtra por `tokenHash`, que é `@unique` —
não há como duas organizações colidirem no mesmo hash) e, a partir daí,
**todo o resto da operação volta a usar `organizationId` explícito**:

1. `resposta.ts` compara `verificacao.organizationId` (o que o TOKEN
   realmente aponta) contra `organizationIdEsperado` (o que a PÁGINA
   resolveu pelo slug da URL) — se não baterem, recusa com a MESMA
   mensagem genérica de token inválido, nunca revelando que o token em
   si é real.
2. As únicas linhas de `PropertyValidationRequest` que um token pode
   afetar são filtradas por `batchId` E `organizationId` juntos — um
   `requestId` de outro lote (inventado ou copiado) nunca casa com essa
   consulta.

### Comprovado por teste funcional (não só por leitura de código)

Ver `14-TESTES-E-HOMOLOGACAO.md` — cenário "token da org A usado com
org B esperada é recusado, SEM consumir o token" (o token continua
válido para o uso legítimo depois da tentativa cross-tenant).

## Varredura cross-tenant legítima (automação)

`processarOrganizacoesComAutomacaoAtiva` usa `prismaPlatform` (client
sem a guarda, já existente no projeto para uso de Platform Operator)
para UMA ÚNICA consulta: "quais organizações têm a automação ligada".
Tudo que vem depois volta a usar `prisma` guardado, sempre com o
`organizationId` de UMA organização por vez. Encontrado como bug real
durante a verificação funcional desta fase (a consulta original usava
`prisma` guardado e lançava erro) — corrigido antes de qualquer
publicação.

## Alteração de IDs na URL

- Trocar o `token` na URL pública: cai em "token inválido" (hash não
  bate com nenhum registro).
- Trocar o `orgSlug` mantendo um token de outra organização: recusado
  (ver item 1 acima).
- Trocar o `requestId` numa submissão (tentando aprovar/alterar um
  imóvel de outro lote): filtrado pelo `where` composto
  `batchId + organizationId` — nunca casa.

## Demo

`enviarEmailValidacaoImovel` recusa e-mail real quando
`organization.isDemo` — a Demo pode gerar lote e link normalmente (para
demonstrar o fluxo), só o envio de e-mail real é bloqueado.
