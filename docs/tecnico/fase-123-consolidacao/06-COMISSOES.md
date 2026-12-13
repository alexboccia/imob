# 06 — Comissão por imobiliária (homologação)

## Verificações pedidas pelo briefing

| Item | Resultado |
|---|---|
| Persistência | Confirmada — `salvarComissaoPadrao`/`buscarComissaoPadrao` (`src/app/app/configuracoes/comissao-actions.ts`), testado em `comissao-configuracao.test.ts` teste A |
| Validação | `interpretarPercentualComissaoPadrao` — zero, negativo, >100, 3 casas decimais, texto inválido todos recusados (9 testes unitários + teste C de integração) |
| Isolamento por organização | Teste E ("isolamento multi-tenant") — duas organizações configuram valores diferentes, cada uma só vê o próprio |
| Permissões administrativas | Teste B — papel BROKER (sem `PAPEIS_GESTAO_CONFIGURACOES`) recusado; revalidado nesta fase com o papel lido do banco (`papelAtual()`), não do mock de sessão |
| Ausência de alteração retroativa | Teste F — configurar o percentual padrão depois de uma negociação fechada com comissão registrada nunca reescreve `PropertyInterest.commissionValue` |
| Compatibilidade com negociações existentes | Mesmo teste F confirma isso diretamente |
| Valores nulos/ausentes | Teste D — percentual vazio limpa a configuração (volta a `null`), nunca grava zero |
| Migração de dados existentes | Ver `03-MIGRATIONS.md`, Cenário 2 — linha de `organization_settings` pré-existente ganhou a coluna nova como `NULL`, sem backfill, sem erro |
| Comportamento de erros | Erros de validação retornam `ActionState` com `success: false` e mensagem específica, nunca um 500 ou exceção não tratada |

## Execução combinada com a Fase 120

Rodado junto com os testes de outbox/R2 da Fase 120 (`storage-cleanup.test.ts`, `legacy-e-orfaos.test.ts`) na mesma invocação de `vitest` — 221/221 testes aprovados, confirmando que a tabela `organization_settings` (tocada pela Fase 122) e `platform_storage_cleanup_tasks`/R2 (tocadas pela Fase 120) não têm nenhuma interferência mútua.

## Nenhuma regra financeira nova foi criada

Reconfirmado nesta fase: `src/lib/comissao-configuracao.ts` só valida e persiste um número — nenhum cálculo automático de comissão, nenhuma aplicação a negociação real, nenhuma regra de split foi adicionada. O percentual existe apenas como entrada futura de um atalho de UI (`calcularComissaoPorPercentual`, já existente antes desta fase, ainda não conectado a esta configuração).

## Veredito desta etapa

Infraestrutura de comissão homologada — persistência, validação, isolamento e ausência de efeito retroativo confirmados por teste, em conjunto com o restante do sistema.
