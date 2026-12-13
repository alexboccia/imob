# 04 — Segurança multi-tenant (homologação conjunta 120 + 122)

## Escopo verificado

Os 6 modelos adicionados à guarda automática (Fase 122) foram homologados em conjunto com as superfícies construídas pela Fase 120 (outbox de limpeza, inventário de órfãos) que também tocam dados cross-tenant por natureza.

## Verificações realizadas

1. **Consultas Prisma, APIs, Server Actions, rotas**: suíte combinada (16 arquivos, 221 testes — ver `11-REGRESSAO-COMPLETA.md`) exercitando `tenant-scoping-fase122.test.ts`, `organization-delecao.test.ts`, `storage-cleanup.test.ts`, `legacy-e-orfaos.test.ts`, `comissao-configuracao.test.ts`, `billing/provider.test.ts`, `property-image-*.test.ts`, `r2-media.test.ts`, `pipeline.test.ts`, `escopo-comercial.test.ts` — todos aprovados rodando **juntos**, não só isoladamente.
2. **Uploads**: `r2-media.test.ts` e `imovel-remocao-r2.test.ts` confirmam que `removerObjetosR2` continua rejeitando qualquer chave fora do prefixo da organização, inalterado pela Fase 122.
3. **Exclusões**: `organization-delecao.test.ts` (9 testes) confirma cascata completa sem cruzar organizações (teste I: "excluir a organização A nunca toca dados da organização B").
4. **Outbox**: `storage-cleanup.test.ts` confirma que a tarefa criada por `deletarOrganization` nunca mistura prefixo/organizationId de duas organizações diferentes — cada tarefa tem exatamente um `organizationId` e um `prefix` (`${organizationId}/`).
5. **Inventário R2**: `legacy-e-orfaos.test.ts` confirma que o cruzamento cross-tenant (uso legítimo de `prismaPlatform`) continua funcionando após os 6 modelos entrarem na guarda — `PropertyPresentationMaterial` é um desses 6, e é exatamente o modelo que `legacy-e-orfaos-actions.ts` consulta via `prismaPlatform` (que deriva do client SEM a extensão, logo não é afetado pela guarda nova). Teste dedicado em `tenant-scoping-fase122.test.ts` (teste F) confirma isso explicitamente.
6. **Comissão**: `comissao-configuracao.test.ts` (teste E, "isolamento multi-tenant") confirma que o percentual configurado por uma organização nunca aparece ao consultar outra.
7. **CRM/Pipeline**: `escopo-comercial.test.ts` e `pipeline.test.ts` (126 testes) seguem aprovados após o gate duplo — nenhuma regressão de escopo comercial introduzida.
8. **Billing**: `billing/provider.test.ts` — nenhuma superfície de dado por organização nova foi criada (a arquitetura é só tipos e uma tabela pura de transições), nada a testar de isolamento além do que já existe em `Subscription`.

## Cenários explícitos pedidos pelo briefing — todos confirmados

| Cenário | Confirmado por |
|---|---|
| Organização A não acessa dados da B | `tenant-scoping-fase122.test.ts` (6 testes), `organization-delecao.test.ts` (teste I) |
| Organização A não altera dados da B | Mesma guarda de `where`/`update` testada nos arquivos acima |
| Organização A não exclui dados da B | `organization-delecao.test.ts` (teste I) |
| IDs manipulados não contornam autorização | `proposta-negociacao.test.ts` (teste "IDOR", já existente, revalidado) |
| Super Admin mantém acessos legítimos | `tenant-scoping-fase122.test.ts` (teste F — `prismaPlatform` continua funcionando) |
| Tarefas de limpeza não atravessam organizações | `storage-cleanup.test.ts` (prefixo/organizationId únicos por tarefa) |
| Configurações de comissão permanecem isoladas | `comissao-configuracao.test.ts` (teste E) |

## Nenhuma proteção foi enfraquecida para fazer teste passar

A única correção aplicada nesta fase em código de teste (`organization-delecao.test.ts`, `storage-cleanup.test.ts`) foi **restringir** o escopo de um `deleteMany` de limpeza de teste (de "tabela inteira" para "só as linhas desta organização/teste") — uma correção que torna o teste mais rigoroso, não menos. Nenhuma asserção de segurança foi relaxada, nenhum `where` de produção foi removido ou ampliado.

## Veredito desta etapa

Isolamento multi-tenant homologado nas duas fases combinadas, sem nenhuma falha de segurança encontrada — a única falha encontrada foi de isolamento **entre arquivos de teste**, não de isolamento de dados de produção, e foi corrigida (ver `10-ESTABILIZACAO-E2E.md` e `11-REGRESSAO-COMPLETA.md`).
