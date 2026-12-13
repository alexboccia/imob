# 10 — Credenciais

## Segredos necessários — inventário reconfirmado

Idêntico ao levantado na Fase 125 (`10-CREDENCIAIS.md`, 14 famílias de variáveis). **Nenhuma variável nova foi introduzida pelo trabalho desta fase** — a correção do limite de usuários, a consolidação do STARTER e a preparação da Imobiliária Demo não exigem nenhum segredo próprio.

## Auditoria de referências inseguras

Reconfirmado por `grep` em todo o código novo/alterado desta fase (`convite/[token]/actions.ts`, `bootstrap-starter-p9.ts`, `email.ts`, `prisma/seed-demo.ts`, `organizations/page.tsx`): **zero ocorrência** de credencial hardcoded.

## Credenciais hardcoded — nenhuma encontrada

Confirmado — não havia nenhuma antes desta fase, e nenhuma foi introduzida.

## Sequência de rotação — já documentada e completa

`docs/operations/secrets-rotation.md` (pré-existente, revisado, sem necessidade de alteração).

## Atualização de ambientes e testes pós-rotação

Idem — já cobertos pelo runbook existente.

## Dependências entre serviços

Nenhuma nova. `DATABASE_URL` continua sendo a dependência crítica (sem ela, `/api/health` fica 503); R2/Resend/Upstash continuam opcionais com fail-open/soft documentado.

## Risco registrado

A exposição da credencial Neon (duas vezes, 2026-09-16 e 2026-10-13) **permanece pendente de rotação**, por decisão do proprietário, adiada para a preparação final do lançamento. Este bloqueio operacional continua registrado nesta fase, sem alteração de status.

## Nenhuma rotação real executada

Confirmado — nenhuma credencial real foi acessada, impressa, copiada para este ou qualquer outro relatório, ou alterada.
