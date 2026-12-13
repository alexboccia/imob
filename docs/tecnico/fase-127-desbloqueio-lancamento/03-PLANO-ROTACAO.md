# 03 — Plano de rotação de credencial (preparado, não executado)

## Procedimento (idêntico em essência ao já documentado em `docs/operations/secrets-rotation.md`, detalhado para execução)

1. No painel Neon: criar uma **nova role/senha** para `neondb_owner` (ou role equivalente), sem apagar a atual.
2. Copiar a nova connection string **sem pooling** (recomendação da própria Neon para operações administrativas/backup) por um mecanismo seguro (gerenciador de secrets, nunca chat/e-mail/documento).
3. Atualizar `DATABASE_URL` na DigitalOcean: App-Level Environment Variables (serviço web) **e** no Job de pre-deploy `imob2` (mesma referência de variável, confirmar que aponta para o mesmo secret).
4. Redeploy (a troca de env var normalmente dispara rebuild automático — confirmar no painel).
5. Validar: `GET /api/admin/diagnostics` (autenticado como OWNER/ADMIN) confirma conectividade real (`SELECT 1`) com a credencial nova.
6. **Só depois de validar**: revogar a credencial antiga no painel Neon.
7. Executar `scripts/health-check-deep.ts` (opcional, verificação adicional fora do runtime da aplicação).

## Scripts de verificação preparados nesta fase

Nenhum script novo foi necessário — `/api/admin/diagnostics` e `scripts/health-check-deep.ts` já existem e já fazem exatamente a verificação de conectividade real necessária (confirmado lendo `src/lib/health.ts`).

## Testes pós-rotação

| Verificação | Mecanismo |
|---|---|
| Conectividade com a credencial nova | `/api/admin/diagnostics` → `checarBancoDeDados()` real |
| Aplicação segue servindo tráfego | `/api/health` → 200 |
| Nenhuma sessão de usuário afetada | `DATABASE_URL` não assina sessão (isso é `AUTH_SECRET`, não tocado) |
| Migrations continuam aplicáveis | `npx prisma migrate status` contra a credencial nova |

## Checklist de recuperação, se algo der errado

1. Se a aplicação não conectar com a credencial nova: reverter `DATABASE_URL` na DigitalOcean para a credencial antiga (ainda não revogada) e redeploy — por isso a ordem "validar antes de revogar" é obrigatória.
2. Se a credencial antiga já tiver sido revogada por engano antes da validação: criar uma terceira credencial imediatamente, mesma sequência.
3. Nenhum dado é perdido em nenhum cenário de rollback de credencial — rotação de senha não afeta os dados armazenados.

---

## AUTORIZAÇÃO OPERACIONAL 127-A1 — ROTAÇÃO DE CREDENCIAL NEON

**Ações exatas**: os 7 passos do procedimento acima.

**Serviços afetados**: aplicação web (DigitalOcean App Platform), Job de pre-deploy `imob2`, banco Neon de produção (só a credencial, nunca o schema ou os dados).

**Ordem de execução**: criar nova credencial → atualizar DO (app + job) → redeploy → validar → revogar antiga.

**Possível indisponibilidade**: nenhuma esperada se a sequência for seguida (nova credencial validada antes de revogar a antiga); risco de indisponibilidade real só existe se a ordem for invertida (revogar antes de validar).

**Riscos**: erro de digitação na nova connection string (mitigado pela validação antes da revogação); esquecer de atualizar o Job `imob2` além do serviço web (ambos usam `DATABASE_URL`, confirmar os dois).

**Procedimento de validação**: `GET /api/admin/diagnostics` com a credencial nova, antes de revogar a antiga.

**Procedimento de recuperação**: reverter para a credencial antiga (ainda válida) na DigitalOcean + redeploy, se a validação falhar.

**Ações que dependem do proprietário**: acesso ao painel Neon e ao painel DigitalOcean — nenhuma parte deste procedimento pode ser executada por esta sessão sem esse acesso.

**Esta operação NÃO foi executada.** Aguardando aprovação específica do proprietário antes de qualquer ação real.
