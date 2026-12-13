# 06 — Comissão configurável por imobiliária

Mapeado para: **AUD-121-006** (status: **infraestrutura implementada**; a regra comercial completa de cálculo de comissão continua não definida, por decisão correta de não inventar — ver abaixo).

## Investigação feita antes de desenhar a estrutura

Lido `src/lib/comissao.ts` por completo, que já documenta (comentário de auditoria do próprio time, Fase 10) que não existe NENHUM percentual/taxa/fee de comissão configurável em nenhum model, que `Deal.commission` é código morto, e que o produto não tem split entre imobiliária/corretor. A comissão de um negócio é hoje só um valor em reais informado manualmente (`PropertyInterest.commissionValue`).

**Decisão**: como o briefing explicitamente autoriza implementar "apenas a infraestrutura segura e configurável, sem inventar cálculos financeiros" quando a regra comercial completa não está definida — e ela genuinamente não está (não existe decisão sobre se o percentual varia por tipo de negócio, por corretor, com ou sem split) —, a infraestrutura criada é um **percentual padrão sugerido**, nunca uma regra de cálculo automático.

## O que foi implementado

- **Schema**: `OrganizationSettings.defaultCommissionPercent Decimal? @db.Decimal(5,2)` — nullable, isolado por organização (migration aditiva, ver `11-MIGRATIONS.md`).
- **Validação**: `src/lib/comissao-configuracao.ts` — `interpretarPercentualComissaoPadrao()`, mesma filosofia de `comissao.ts` (zero recusado, ausência é um estado legítimo, no máximo 2 casas decimais, teto de 100%).
- **Server Actions**: `src/app/app/configuracoes/comissao-actions.ts` — `salvarComissaoPadrao()` (exige papel `PAPEIS_GESTAO_CONFIGURACOES`, o mesmo portão de permissão do resto de Configurações) e `buscarComissaoPadrao()` (leitura).

## Garantias confirmadas por teste, não apenas por desenho

- **Configuração isolada por organização**: duas organizações configuram percentuais diferentes e cada uma só vê o próprio.
- **Permissão administrativa**: papel BROKER (sem `PAPEIS_GESTAO_CONFIGURACOES`) é recusado.
- **Validação de valores**: zero, negativo, acima de 100, três casas decimais e texto não numérico são todos recusados; nada é gravado quando a validação falha.
- **Tratamento de ausência**: enviar o campo vazio limpa a configuração (volta a `null`), nunca grava zero.
- **Sem alteração retroativa**: configurar o percentual padrão depois de uma negociação já fechada com comissão registrada NUNCA reescreve `PropertyInterest.commissionValue` — testado explicitamente.
- **Compatibilidade com negociações existentes**: o teste acima também confirma que a nova configuração não interfere em nada do fluxo de comissão já existente.

## O que NÃO foi feito, e por quê

- **Nenhuma tela de UI** foi conectada a este percentual ainda (nem no formulário de Configurações, nem como sugestão na tela de negociação, que já tem `calcularComissaoPorPercentual()` como atalho client-side). Decisão de produto (onde exibir, como popular o atalho) não foi tomada nesta fase — a Server Action e a leitura já existem e estão prontas para essa integração quando aprovada, mas conectar a UI é uma decisão de UX que vai além de "infraestrutura segura e configurável".
- **Nenhuma regra de cálculo automático** (percentual × valor fechado = comissão aplicada automaticamente) foi criada — seria inventar uma regra financeira sem aprovação, exatamente o que o briefing proíbe.

## Testes

15 testes novos, todos aprovados: 9 unitários (`src/lib/comissao-configuracao.test.ts`) + 6 de integração (`tests/integration/comissao-configuracao.test.ts`).
