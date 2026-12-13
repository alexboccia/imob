# 01 — Bloqueios iniciais (confirmados, não reauditados)

## Estado do repositório no início desta fase

- HEAD: `a570b6e` — confirmado, idêntico ao informado.
- Alterações locais acumuladas: idênticas ao final da Fase 126 (nenhuma alteração entre o fim da 126 e o início desta fase).
- Migrations pendentes: 3 (`add_platform_storage_cleanup_task`, `add_organization_default_commission_percent`, `add_organization_is_demo`), 78 no total.
- Scripts operacionais confirmados existentes: `scripts/backup-postgres.sh`, `scripts/restore-postgres-test.sh`, `scripts/migrate-deploy.ts`, `scripts/health-check-deep.ts`, `scripts/bootstrap-starter-p9.ts`, `scripts/reconciliar-planos-p9.ts`, `scripts/seed-platform-operator.ts`, `scripts/reset-platform-operator-password.ts`, mais os scripts de seed (`prisma/seed.ts`, `prisma/seed-demo.ts`, `prisma/seed-e2e.ts`).
- Drift pré-existente: `src/app/layout.tsx`, `public/demo-fotos/` — presentes e intocados.

## Bloqueios confirmados (herdados da Fase 126, não reinventados)

### Operacionais

- **P0 — Credencial Neon exposta** (2026-09-16 e 2026-10-13). Rotação pendente, por decisão do proprietário.
- **P1 — Publicação das alterações acumuladas**: depende do P0 + backup real validado.

### Comerciais

- Preços finais dos planos.
- Limites comerciais definitivos.
- Escolha do provedor de billing.
- Definição dos módulos da primeira versão comercial.

## Dependência entre backup, credenciais, migrations e deploy

```
Rotação de credencial (P0)
        ↓
Backup real de produção (usa a credencial NOVA)
        ↓
Restauração de verificação (usa o backup real, nunca produção)
        ↓
Migrations em produção (aplicadas pelo Job de pre-deploy, no mesmo deploy que publica o código)
        ↓
Deploy (push em main → build → migrations → tráfego novo)
```

Nenhuma etapa pode ser antecipada em relação à anterior — backup real sem credencial nova seria usar a credencial exposta (proibido); migration em produção sem backup real validado deixaria a publicação sem rede de segurança.

## Nenhum bloqueio novo foi inventado

Esta fase trabalha exclusivamente sobre os bloqueios já listados na Fase 126 — nenhum item adicional foi criado para preencher a documentação.

## Nenhuma limpeza destrutiva executada

Confirmado.
