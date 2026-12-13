# 12 — DigitalOcean

## Validação local

Build (`npm run build`), start (`next start`), variáveis de ambiente, health checks, dependências, feature flags, estratégia de publicação/rollback — todos já validados com evidência real na simulação de publicação da Fase 125 (banco isolado migrado, app iniciada, health check 200, site público servindo dados reais). Nenhuma alteração desde então.

## Scripts e configurações locais

`scripts/migrate-deploy.ts` revalidado nesta fase como parte do Cenário C da homologação de migrations (`08-MIGRATIONS.md`) — continua se comportando exatamente como documentado em `docs/operations/deployment-runbook.md`.

## `.do/app.yaml` — ausência confirmada, não corrigida

Mesma lacuna de rastreabilidade já registrada nas Fases 121/125 — não corrigível sem acesso ao painel/API da DigitalOcean.

## Nenhum deploy executado

Confirmado.
