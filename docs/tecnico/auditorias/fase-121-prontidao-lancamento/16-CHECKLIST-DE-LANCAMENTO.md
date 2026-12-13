# 16 — Checklist de lançamento

## Técnico — bloqueante

- [ ] Rotacionar credencial Neon exposta (AUD-121-016).
- [ ] Atualizar segredo `DATABASE_URL` na DigitalOcean com a credencial rotacionada.
- [ ] Confirmar conectividade pós-rotação (`/api/health`).
- [ ] Executar backup real de produção (`scripts/backup-postgres.sh`, já testado localmente).
- [ ] Testar restauração desse backup real em ambiente isolado.
- [ ] Revisar a migration `20261013011821_add_platform_storage_cleanup_task` uma última vez.
- [ ] Publicar Etapas 120-D/E (commit, push, deploy).
- [ ] Executar smoke tests em produção após o deploy.
- [ ] Confirmar `/platform/storage-cleanup` exige Super Admin e retenção de 30 dias em produção.
- [ ] Validar visualmente a compressão de imagens com fotos reais autorizadas (AUD-121-020).
- [ ] Ativar `PROPERTY_IMAGE_COMPRESSION_ENABLED=true` em produção, após validação acima.
- [ ] Adicionar os 6 modelos de tenant faltantes a `TENANT_SCOPED_MODELS` (AUD-121-001).
- [ ] Criar teste de integração para `deletarOrganization` (AUD-121-004).
- [ ] Confirmar Upstash (rate limiting) configurado em produção (AUD-121-007).

## Comercial — decisão necessária antes do lançamento

- [ ] Decidir preços/limites finais (proposta vs. valores reconciliados reais) — AUD-121-005.
- [ ] Decidir sobre a regra "Pipeline fora do BASICO" e corrigir se mantida — AUD-121-002.
- [ ] Decidir sobre os 11 módulos decorativos do catálogo — AUD-121-003.
- [ ] Decidir sobre comissão configurável por imobiliária (feature ausente) — AUD-121-006.
- [ ] Confirmar que o modelo de vendas assistidas (sem billing self-service) é aceitável para o lançamento — AUD-121-017.

## Operacional

- [ ] Testar domínio customizado real contra CNAME, se a feature for oferecida no lançamento (AUD-121-011).
- [ ] Confirmar healthcheck pós-deploy real no painel da DigitalOcean.

## Não bloqueante — pode ser feito após o lançamento

- [ ] CSRF dedicado em rotas REST sensíveis (AUD-121-009).
- [ ] Segregação de visão de equipe no CRM por responsável (AUD-121-010).
- [ ] Teste E2E de responsividade para `/platform` (AUD-121-013).
- [ ] Redução de `waitForTimeout` em testes E2E (AUD-121-014).
- [ ] Reorganização da suíte E2E para reduzir flake de recurso (AUD-121-015).
- [ ] Versionamento da configuração de deploy (AUD-121-018).
- [ ] Pré-requisitos da Imobiliária Demo (`isDemo`, gate de e-mail).
- [ ] Auditoria de acessibilidade dedicada.

## O que já está pronto, sem pendência

- Isolamento multi-tenant (arquitetura geral, sem exploração comprovada).
- CRM (módulo mais maduro e testado).
- Fases 120-A/C em produção.
- Scripts de backup/restore (testados localmente, aguardando só credencial real).
- CI/CD, rollback runbook, observabilidade (Sentry com scrubbing de PII).
- Gestão de usuários, imóveis, administração geral da plataforma (exceto 120-D/E).
