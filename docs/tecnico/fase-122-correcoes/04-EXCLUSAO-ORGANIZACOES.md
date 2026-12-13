# 04 — Exclusão de organizações

Mapeado para: **AUD-121-004** (status: **resolvido** — cobertura de teste criada; nenhum bug de produto encontrado em `deletarOrganization`).

## Por que um arquivo novo, e não reaproveitar o existente

`tests/integration/storage-cleanup.test.ts` já chamava `deletarOrganization` como parte da configuração de seus próprios testes (focados na tarefa de limpeza de storage), mas nunca testava a exclusão **em si** como o assunto principal. `tests/integration/organization-delecao.test.ts` (novo, 9 testes) cobre a função como o briefing pediu — não como efeito colateral de outra feature.

## Cobertura criada

| Cenário pedido pelo briefing | Teste |
|---|---|
| Exclusão autorizada | A) Super Admin + slug correto apaga e cria a tarefa de limpeza |
| Exclusão não autorizada (papel) | B) operador sem papel Super Admin não apaga nada |
| Exclusão não autorizada (sem sessão) | C) sem sessão válida, redireciona pro login, não apaga nada |
| Organização inexistente | D) recusa genérica, sem erro não tratado |
| Confirmação incorreta | E) slug errado não apaga nada |
| Organização com usuários | F) `OrganizationMember` apagado, `User` preservado |
| Organização com imóveis | F) `Property` (+ cascata `Media`) apagado |
| Organização com clientes | F) `Person` apagado |
| Organização com imagens/materiais | F) `PropertyPresentationMaterial` apagado |
| Organização com negociações | F) `PropertyInterest` + `Participant` + `Payment` + `Offer` apagados sem erro de FK |
| Falhas intermediárias | G) `idempotencyKey` duplicada força falha no primeiro passo da transação — nada é apagado |
| Idempotência | H) excluir duas vezes a mesma organização não trava; a segunda recusa genericamente |
| Retenção/Outbox | A) tarefa criada com `status: PENDENTE`, `eligibleAt` ≥ 29 dias no futuro, `prefix` correto |
| Isolamento multi-tenant | I) excluir a organização A nunca toca dados da organização B |

Recuperação após crash já tinha cobertura dedicada em `tests/integration/storage-cleanup.test.ts` (teste "recuperação de falha: tarefa travada em EM_PROCESSAMENTO há mais de 10 minutos pode ser retomada", da Fase 120) — não duplicada aqui.

## Nenhum bug de produto encontrado

A investigação confirmou que `deletarOrganization` (`src/app/platform/organizations/[id]/actions.ts:397-505`) já estava correta: transação única, ordem de cascata respeitando FKs, criação da tarefa de limpeza **antes** de qualquer `deleteMany` (se falhar, nada é apagado), preservação de `User`. A ausência era exclusivamente de teste, não de código — exatamente como a Fase 121 havia classificado (confirmado, não hipotético).

## Testes

9/9 aprovados (`tests/integration/organization-delecao.test.ts`). Nenhuma exclusão real foi executada fora de bancos de teste descartáveis.
