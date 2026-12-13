# 16 — Checklist de lançamento

Cada item com status, evidência, responsável pela próxima ação, bloqueio (se houver) e critério de aprovação.

## Segurança

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério de aprovação |
|---|---|---|---|---|---|
| Isolamento multi-tenant | ✅ Homologado | 15+ testes dedicados, revalidados | — | Nenhum | Suíte combinada aprovada (feito) |
| Limite de usuários na aceitação | ✅ Corrigido | `convite-membro.test.ts` | — | Nenhum | Teste aprovado (feito) |
| Rate limiting (Upstash) | 🔴 Pendente | `kv-store.ts`, fail-open confirmado | Confirmar variável em produção | Operacional | Variável presente no painel DO |

## Banco de dados

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Migrations (3 cenários) | ✅ Homologado | `08-MIGRATIONS.md` | Aplicar via Job real após credencial | Credencial | `migrate status` limpo em produção |
| Schema/constraints | ✅ Homologado | 53 tabelas, FKs íntegras | — | Nenhum | Feito |

## Backup

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Mecanismo (local) | ✅ Testado | Dump real 5,18MB, SHA-256 | Executar contra produção | Credencial rotacionada | Hash validado pós-rotação |

## Restauração

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Mecanismo (local) | ✅ Testado | 53/53 tabelas idênticas | Validar contra backup real | Backup real feito | Contagens idênticas |

## Credenciais

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Inventário | ✅ Completo | `10-CREDENCIAIS.md` | — | Nenhum | Feito |
| Rotação Neon | 🔴 **Pendente** | Memória persistente | Rotacionar no painel Neon | Decisão do proprietário (adiada) | Nova credencial validada antes de revogar a antiga |

## Migrations

Ver seção "Banco de dados" acima.

## Deploy

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Pipeline de build/start | ✅ Simulado com sucesso | Fase 125, `16-SIMULACAO-PUBLICACAO.md` | Executar real | Credencial + decisão de publicar 120-D/E | Deploy real + health check 200 |

## Rollback

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Estratégia documentada | ✅ Completo | `docs/operations/rollback-runbook.md` | — | Nenhum | Feito |

## R2

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Outbox/retenção/inventário | ✅ Homologado localmente | 10+6+8 testes | Publicar (120-D/E) | Credencial + backup real | Migration aplicada + smoke test |

## Compressão

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Automatizada | ✅ 13 testes aprovados | `property-image-processar.test.ts` | — | Nenhum | Feito |
| Validação visual humana | 🔴 **Pendente** | Nunca contornada | Inspecionar fotos reais autorizadas | Amostra de fotos reais | Aprovação humana explícita |

## Billing

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Arquitetura | ✅ Pronta, revisada | `billing/provider.ts` | Integrar quando decidido | Decisão comercial + provedor | Matriz de decisões aprovada |

## Planos

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Consistência técnica | ✅ Homologado | Fonte única consolidada (3ª vez) | — | Nenhum | Feito |
| Preços/limites finais | 🔴 Pendente | `04-PLANOS-E-LIMITES.md` | Decisão comercial | Decisão do proprietário | Aprovação explícita |

## Onboarding

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Jornada completa | ✅ Homologada | `05-ONBOARDING.md` | — | Nenhum | Feito |

## Demo

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Infraestrutura de isolamento | ✅ **Pronta nesta fase** | `isDemo`, gate de e-mail, filtro de listagem | Executar `seed-demo.ts` quando autorizado | Autorização do proprietário | Confirmação explícita antes de criar |

## Testes

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Suíte completa | ✅ 3827/3827 + 1499/1499 E2E | `15-TESTES.md` | — | Nenhum | Feito |

## Monitoramento

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| `/api/health` externo | 🔴 Pendente | `docs/operations/production-checklist.md` | Configurar uptime monitor | Infraestrutura | Monitor ativo |

## Decisões comerciais

| Item | Status | Evidência | Próxima ação | Bloqueio | Critério |
|---|---|---|---|---|---|
| Preços/limites, billing, módulos decorativos, gating adicional | 🔴 Pendente | `01-INVENTARIO-PENDENCIAS.md` | Decisão do proprietário | Nenhum técnico | Aprovação explícita por item |

## Nenhum item marcado concluído sem evidência real

Confirmado — todo ✅ nesta tabela corresponde a um teste ou execução real documentada, nunca uma afirmação sem evidência.
