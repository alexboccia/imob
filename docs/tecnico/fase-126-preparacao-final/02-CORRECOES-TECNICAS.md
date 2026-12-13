# 02 — Correções técnicas

## 1. Limite de usuários revalidado na aceitação de convite (PND-124-001)

**Problema confirmado**: `verificarLimiteUsuarios` era checado só em `convidarUsuario` (criação do convite), que nunca eleva a contagem de membros `ACTIVE` que a própria checagem lê — convidar não é bloqueado por esse motivo. `definirSenhaConvite` (aceitação, o passo que de fato eleva a contagem) nunca revalidava o limite.

**Correção**: `src/app/app/convite/[token]/actions.ts` — `verificarLimiteUsuarios(organizationId)` chamado dentro da mesma transação, depois do token confirmado válido e antes de ativar o vínculo. Se o limite já foi atingido, a transação inteira é revertida (lançando, não só retornando `false` — devolver `false` sem lançar teria comitado o consumo do token mesmo assim) — **o token permanece válido, não consumido**, e a pessoa recebe uma mensagem clara orientando contato com o administrador.

**Por que essa correção é segura e não uma regra nova**: aplica a MESMA regra que já existe (`verificarLimiteUsuarios`, mesma mensagem de erro adaptada ao contexto do convidado) no momento em que ela de fato precisa valer — nenhuma política nova foi inventada.

**Teste**: `tests/integration/convite-membro.test.ts` — novo teste prova que a segunda aceitação acima do limite é recusada, o total de ativos nunca passa do limite, o token recusado continua válido (`usedAt: null`), e uma tentativa posterior com uma vaga liberada tem sucesso.

## 2. Terceira cópia divergente dos valores do STARTER (PND-126-001)

**Problema confirmado**: `scripts/bootstrap-starter-p9.ts` mantinha seu próprio literal de valores do STARTER, independente de `src/lib/plan-catalog.ts` (a fonte única já consolidada na Fase 122 para `seed.ts` e `reconciliar-planos-p9.ts`). Os valores coincidiam hoje, mas nada impedia uma divergência futura idêntica à já encontrada entre `seed.ts` e `reconciliar-planos-p9.ts` (PRO perdendo `custom-domain`).

**Correção**: refatorado para importar `PLANOS_CATALOGO`/`modulosHabilitadosDoPlano` de `plan-catalog.ts`, com um `throw` explícito se o STARTER algum dia não existir nesse catálogo (fail-closed, nunca um fallback silencioso).

**Teste**: `tests/integration/bootstrap-starter-p9.test.ts` (9 testes, já existentes) revalidados sem alteração — os valores não mudaram, só a fonte.

## 3. Preparação da Imobiliária Demo (ver `13-IMOBILIARIA-DEMO.md`)

Campo `Organization.isDemo`, gate de e-mail em `resolverRemetente` (`src/lib/email.ts`), filtro de listagem em `/platform/organizations`, `prisma/seed-demo.ts` atualizado para marcar `isDemo: true`.

## Nenhuma outra correção de código foi necessária

A revisão combinada de segurança multi-tenant, CRM/Pipeline, planos/limites e billing (ver documentos correspondentes) não encontrou nenhum outro bug — apenas confirmou que as correções das Fases 122-125 permanecem corretas.
