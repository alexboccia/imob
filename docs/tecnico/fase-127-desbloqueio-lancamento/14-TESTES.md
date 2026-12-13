# 14 — Testes

## Gates executados nesta fase

| Gate | Resultado |
|---|---|
| `npx tsc --noEmit` | Aprovado |
| `npm run lint` | Aprovado |
| `npm run build` | Aprovado |
| `npm run test` | **3827 testes, 202 arquivos, todos aprovados** — idêntico à Fase 126 (nenhum código de aplicação ou teste foi alterado nesta fase) |

## E2E — reaproveitado, não repetido sem necessidade

`npm run test:e2e` não foi reexecutado nesta fase: a última execução completa (Fase 126, imediatamente anterior) resultou em **1499/1499 aprovados, zero falhas**, e nenhum código de aplicação foi alterado desde então — só `scripts/backup-postgres.sh`/`restore-postgres-test.sh` (shell scripts operacionais, fora do alcance da suíte E2E) e documentação. Repetir a suíte completa (~20 minutos) sem nenhuma mudança que pudesse afetá-la seria exatamente o tipo de "auditoria genérica redundante" que o briefing desta fase pediu para evitar.

## Testes do mecanismo de backup/restauração com criptografia (nova correção desta fase)

Executados manualmente, fora do Vitest (são scripts shell, não há suíte automatizada para eles):

1. Backup com `BACKUP_ENCRYPT_PASSPHRASE` definida → dump de 5.392.768 bytes, criptografado (AES-256-CBC/PBKDF2), arquivo sem criptografia removido, hash SHA-256 registrado.
2. Restauração com a senha correta → sucesso completo, 53/53 tabelas idênticas à origem.
3. Restauração com senha incorreta → recusada corretamente (`bad decrypt`), nenhuma restauração parcial.
4. `bash -n` em ambos os scripts → sintaxe válida.

## Segurança multi-tenant, planos, CRM/Pipeline, billing, onboarding, R2/outbox, migrations

Todos cobertos pela suíte completa (`npm run test`, 3827 testes) — nenhuma regressão.

## Nenhuma falha mascarada

Nenhum retry indiscriminado foi usado. Nenhum teste foi alterado nesta fase.
