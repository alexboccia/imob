# Fase 152.2 — Comparador de planos

## Escopo entregue

Nova rota `/platform/plans/comparar`, acessível por um botão "Comparar
planos" ao lado de "Criar plano" na listagem principal. Matriz dinâmica
construída **inteiramente a partir dos relacionamentos reais** de cada
`Plan` — nenhum dado copiado da página comercial nem presumido pelo
nome do plano.

## 1. Por que a matriz nunca presume

O brief exige explicitamente: "Não presuma que um determinado módulo
pertence a um plano apenas com base no nome comercial." A implementação
segue essa regra literalmente:

- `buscarPlanosParaComparar` (`src/lib/platform/comparador-planos.ts`)
  lê `Plan.planModules.module` — a mesma relação que `moduloHabilitado`
  (`src/lib/entitlements.ts`) usa pra decidir, em produção, se uma
  organização pode acessar um módulo. Não é uma segunda fonte de
  verdade, é a mesma.
- Ausência de linha `PlanModule` para um par `(planId, moduleId)` é
  tratada exatamente como `enabled: false` — idêntico à semântica já
  estabelecida em `moduloHabilitado`, nunca reinterpretada aqui.
- O catálogo de colunas de módulo vem de `Module.findMany({ active:
  true })`, não de uma lista fixa no código — um módulo novo cadastrado
  no futuro aparece automaticamente na matriz, sem precisar editar esta
  tela.

## 2. Achado: "Validação de imóveis" não é um módulo

Durante o diagnóstico, confirmei por grep que a Fase 145 (Validação
Periódica de Imóveis) **não é controlada por nenhum `Module`/
`PlanModule`** — é uma configuração própria de cada organização
(`OrganizationSettings.propertyValidationEnabled` e campos
relacionados), independente do plano contratado. O brief lista
"Validação de imóveis" entre as funcionalidades a comparar, mas
representá-la como uma coluna de check/cross por plano seria inventar
uma regra de negócio que não existe. A matriz traz uma nota explícita
sobre isso, em vez de uma linha fabricada.

## 3. Armazenamento

Mesma conclusão já documentada na Fase 151.3: nenhum plano tem um
limite de armazenamento configurado hoje (`PlanLimit` não tem nenhuma
linha com `feature` relacionada a storage). A matriz mostra essa
ausência como uma nota, não como "ilimitado" (que seria uma afirmação
diferente e não comprovada).

## 4. Segurança e performance

- `requirePlatformOperator()` — mesma porta de entrada de toda página
  do Platform Admin.
- 2 consultas no total (`Plan.findMany` com `include` + `Module.findMany`),
  nunca uma consulta por plano ou por módulo — confirmado por leitura
  do código antes do commit.
- Nenhuma escrita — comparador é 100% leitura.

## 5. Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- `tests/integration/platform-comparador-planos.test.ts` (novo, 4
  testes, isolados por `planId` próprio — mesma lição de concorrência
  das Fases 151.1/152.1):
  - HA) só módulos realmente habilitados aparecem como incluídos —
    desabilitado explicitamente e nunca associado dão o mesmo
    resultado (`false`), nenhum presumido pelo nome do plano.
  - HB) limite configurado aparece como número; sem configuração
    aparece como ilimitado (`null`).
  - HC) trial expõe `isTrial`/`trialDays` corretamente.
  - HD) catálogo de módulos inclui módulos que o plano testado não usa.
- Suíte completa: **4224/4224 testes passando** (4 novos).
- `next build`: concluído sem erros, rota `/platform/plans/comparar`
  registrada.

## 6. Limitações e pendências

- Responsividade: tabela com `overflow-x-auto` em telas pequenas — é a
  abordagem mais honesta para uma matriz de 4+ colunas em mobile (sem
  truncar nem esconder planos arbitrariamente), mas não foi confirmada
  visualmente em um dispositivo real por mim (mesma razão de sempre).
- Gráfico/visual mais rico (ex: destacar o "melhor" plano por critério)
  não foi pedido explicitamente nesta subfase e não foi adicionado,
  para não inflar escopo além do que o brief pede.
