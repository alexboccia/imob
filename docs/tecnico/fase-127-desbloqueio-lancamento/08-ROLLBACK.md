# 08 — Rollback

## Estratégia existente — reconfirmada, sem alteração

`docs/operations/rollback-runbook.md` (pré-existente, maduro, testado com evidência real contra uma migration destrutiva histórica) continua preciso. As 3 migrations pendentes desta janela de publicação são todas aditivas — pela própria tabela de decisão do runbook, um rollback de código para antes delas seria seguro mesmo com elas já aplicadas em produção.

## Aplicação às migrations desta janela

| Migration | Tipo | Rollback de código sozinho é seguro? |
|---|---|---|
| `add_platform_storage_cleanup_task` | Aditiva (nova tabela) | Sim |
| `add_organization_default_commission_percent` | Aditiva (coluna nullable) | Sim |
| `add_organization_is_demo` | Aditiva (coluna com default) | Sim |

## Procedimento

`git revert` + push (nunca só o botão do painel) — mantém `main` consistente com o deployment ativo (`rollback-runbook.md`, seção 1).

## Preservação de dados

Nenhuma das 3 migrations remove ou renomeia dado — reverter o código nunca descartaria informação já gravada (ex.: um `defaultCommissionPercent` já configurado continuaria no banco, só não seria mais lido pela UI revertida).

## Backup/restore como rede de segurança adicional

Se, apesar de tudo, um rollback de dados for necessário (cenário não esperado para esta janela, dado que todas as migrations são aditivas), o mecanismo já testado em `04-BACKUP-PRODUCAO.md`/`05-RESTAURACAO-ISOLADA.md` está pronto para uso.

## Interrupção de operações perigosas

`/platform/storage-cleanup` (quando publicado) não tem botão de cancelamento manual de uma tarefa `EM_PROCESSAMENTO` — a trava expira sozinha em 10 minutos. Nenhuma limpeza real é irreversível dentro do período de retenção de 30 dias antes do processamento manual.

## Validação pós-rollback

Mesma sequência do `deployment-runbook.md`: deployment/CI → SHA servido → `migrate status` → `/api/health` → smoke test manual.

## Limitação não presumida

Reverter código nunca desfaz uma migration automaticamente — princípio central do runbook, reafirmado, mesmo que nenhuma migration desta janela exija isso.
