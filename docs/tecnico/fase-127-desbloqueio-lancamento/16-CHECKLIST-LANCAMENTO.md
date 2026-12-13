# 16 — Checklist de lançamento

| Item | Status | Evidência | Próxima ação |
|---|---|---|---|
| Código homologado | ✅ Preparado | tsc/lint/build/3827 testes/1499 E2E (Fase 126, revalidado sem E2E nesta fase) | — |
| Credencial Neon | 🔴 Pendente | Memória persistente, risco registrado | Autorizar 127-A1 |
| Backup real | 🔴 Pendente | Mecanismo testado localmente, com criptografia nova | Autorizar 127-A2 após 127-A1 |
| Restauração real | 🔴 Pendente | Mecanismo testado localmente (53/53 tabelas) | Autorizar 127-A3 após 127-A2 |
| Migrations | ✅ Preparadas | 3 cenários validados (Fase 126) | Aplicadas automaticamente no deploy |
| Deploy | 🔴 Pendente | Plano completo (`07-PLANO-DEPLOY.md`) | Autorizar 127-A5 |
| Rollback | ✅ Documentado | `docs/operations/rollback-runbook.md` + `08-ROLLBACK.md` | — |
| R2/outbox/compressão | ✅ Preparados, não publicados | Testes locais (120-D/E) | Publicar junto do deploy |
| Billing | 🟡 Arquitetura pronta | `11-BILLING.md` | Decisão 127-B1 |
| Planos/preços finais | 🔴 Pendente | `09-PLANOS-E-PRECOS.md` | Decisão do proprietário |
| Módulos do lançamento | 🟡 Proposta objetiva apresentada | `12-MODULOS-COMERCIAIS.md` | Decisão 127-B2 |
| Imobiliária Demo | ✅ Infraestrutura pronta, não executada | `13-IMOBILIARIA-DEMO.md` | Executar quando autorizado |
| Testes | ✅ Completo | `14-TESTES.md` | — |
| Monitoramento externo | 🔴 Pendente | `docs/operations/production-checklist.md` | Configurar uptime monitor |

## Nenhum item marcado concluído sem evidência real

Confirmado.
