# 04 — Estratégia recomendada

## Recomendação: Alternativa C (combinada), adequada ao estágio atual do SaaS

**Camada 1 — Confiar na recuperação nativa da Neon para o curto prazo (0-6h).** Não exige nenhuma ação nova — já existe, mesmo no plano Free, documentado pelo fornecedor. Não precisa de orçamento.

**Camada 2 — Backup lógico manual (`pg_dump`) antes de qualquer migration, e periodicamente além disso.** Scripts já criados e testados nesta fase:
- `scripts/backup-postgres.sh` — gera o dump, com guarda de confirmação explícita (`BACKUP_CONFIRM=yes`).
- `scripts/restore-postgres-test.sh` — restaura em ambiente de teste, com múltiplas guardas contra apontar para produção por engano (`RESTORE_CONFIRM`, verificação de que o destino parece local a menos que explicitamente liberado, verificação de que destino ≠ origem).

Este é o mecanismo que esta auditoria consegue **comprovar funcionando de ponta a ponta** (ver `05-TESTE-DE-RESTAURACAO.md`), mesmo sem acesso à conta Neon real.

## Por que não recomendar só a Camada 1, nem só a Camada 2

- Só a Camada 1 (nativa): janela de 6h é curta demais para qualquer incidente detectado depois disso (ex.: um bug sutil de dados que só aparece dias depois) — e nunca foi confirmada como de fato habilitada na conta real.
- Só a Camada 2 (lógica manual): sem automação, depende de alguém lembrar de rodar antes de cada operação arriscada — insuficiente como única rede de segurança para operações do dia a dia (não relacionadas a uma migration específica).

## Por que não recomendar investimento maior agora

- Upgrade de plano Neon para PITR mais longo nativamente: decisão comercial fora do escopo técnico, já vetada em fases anteriores deste projeto.
- Automação completa (GitHub Action + storage externo, `09-PLANO-DE-AUTOMACAO.md`): razoável como evolução, mas não necessária para desbloquear especificamente a migration da Etapa 120-D, que é pequena e de baixo risco (ver `06-AUDITORIA-MIGRATION-120-D.md`) — o backup manual antes do deploy já é proporcional a esse risco específico.

## Procedimento mínimo recomendado antes de aplicar a migration 120-D em produção

1. Confirmar (com acesso real ao painel/API Neon, hoje indisponível) que o projeto de produção é o esperado e que não há nenhuma outra pendência.
2. Rodar `scripts/backup-postgres.sh` apontando para a connection string **sem pooling** de produção (nunca feito nesta sessão — exige a credencial real, que esta sessão não tem e não deveria ter).
3. Guardar o arquivo de dump resultante fora do Git, em local com controle de acesso (ver `08-SEGURANCA-E-LGPD.md`).
4. Só então aplicar a migration pelo pipeline automático já existente (push→deploy→Job de pre-deploy).
5. Verificar pós-migration (ver `07-RUNBOOK-BACKUP-RESTORE.md`).

Esta sessão **não executou os passos 1, 2 e 4 contra produção** — eles exigem acesso que não existe aqui. O que foi comprovado é que o MECANISMO (passos 2-3 e a capacidade de restaurar) funciona, testado em ambiente local isolado.
