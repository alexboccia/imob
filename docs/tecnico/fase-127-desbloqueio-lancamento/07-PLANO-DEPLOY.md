# 07 — Plano de deploy

## Sequência operacional (adaptada da proposta do briefing à arquitetura real)

1. Confirmar autorização do proprietário para cada etapa sensível (127-A1 a A5).
2. **Resolver o P0**: rotacionar a credencial Neon (127-A1).
3. **Backup real** de produção, criptografado (127-A2).
4. **Restauração de verificação** em banco isolado (127-A3).
5. Confirmar `npx tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build`, `npm run test:e2e` limpos em `main` antes do push (ver `14-TESTES.md` — já confirmados nesta sessão, a revalidar no momento real do push se houver qualquer alteração entre agora e então).
6. **Commit e push** em `main` — fora do escopo de autonomia desta fase, exige autorização explícita separada (não incluída nas 5 autorizações operacionais, porque commit/push antecede e é pré-requisito de todas elas, mas nenhuma fase anterior ou esta autorizou isso automaticamente).
7. CI (GitHub Actions) roda em paralelo — branch protection (se aplicada) exige `verify`+`e2e` verdes antes do merge.
8. DigitalOcean App Platform builda a partir do source (`npm ci && npm run build`).
9. **Job de pre-deploy `imob2`** aplica as 3 migrations pendentes (`scripts/migrate-deploy.ts`) — 127-A4, automático dentro deste passo.
10. Nova versão entra em serviço (rolling), versão anterior sai.
11. **Verificação pós-deploy**: `docs/operations/deployment-runbook.md`, seção 5 — deployment/CI → SHA servido → `npx prisma migrate status` → `/api/health` → `/api/admin/diagnostics` → Sentry sem pico de erro → smoke test manual (login, criar/editar imóvel, site público).
12. **Monitoramento** contínuo (Sentry + `/api/health`, idealmente com monitor externo — ainda não configurado).
13. **Rollback**, se necessário (`08-ROLLBACK.md`) — as 3 migrations são aditivas, rollback de código seguro mesmo com elas aplicadas.

## O que é preservado, confirmado nesta fase

- Compressão de imagens: desativada (`PROPERTY_IMAGE_COMPRESSION_ENABLED` ausente de todo `.env`).
- Limpeza R2: manual, por Super Admin, com confirmação por slug e retenção de 30 dias.
- Nenhuma cobrança real: billing sem integração.
- Preços propostos: não ativados.
- Imobiliária Demo: não criada automaticamente — infraestrutura preparada, execução aguardando autorização.

---

## AUTORIZAÇÃO OPERACIONAL 127-A5 — PUBLICAÇÃO EM PRODUÇÃO

**Plano final**: os 13 passos acima, nesta ordem, sem pular etapas.

**Dependências**: 127-A1 (credencial) → 127-A2/A3 (backup/restore) → autorização de commit/push (fora do escopo das 5 autorizações, mas pré-requisito de todas) → 127-A4 (migrations, automático no deploy).

**Indisponibilidade esperada**: nenhuma planejada — rolling deploy da DigitalOcean + migrations aditivas aplicadas antes do tráfego novo. Risco residual: o Job `imob2` falhar (ver `docs/operations/deployment-runbook.md`, seção 3.3.1 para o procedimento).

**Verificação**: seção "Verificação pós-deploy" acima.

**Rollback**: ver `08-ROLLBACK.md`.

**Esta operação NÃO foi executada.** Aguardando aprovação específica para cada etapa sensível, começando pela rotação de credencial.
