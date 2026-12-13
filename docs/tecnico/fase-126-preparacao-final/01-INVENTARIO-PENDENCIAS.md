# 01 — Inventário único de pendências (Fases 120-126)

Consolidação de todos os achados abertos ao final da Fase 125, com status real após a execução desta fase. Nenhum item foi reclassificado como melhoria apenas para fechar a fase — os itens que permanecem P1/P2 continuam exatamente nessa severidade.

| ID | Origem | Descrição | Severidade | Impacto no lançamento | Dependências | Evidência | Solução proposta | Status | Testes |
|---|---|---|---|---|---|---|---|---|---|
| AUD-121-001 | Fase 121 | 6 modelos fora da guarda de tenant-scoping | P1 | Risco de manutenção, sem exploração comprovada | — | `src/lib/prisma.ts` | Adicionar à `TENANT_SCOPED_MODELS` | ✅ **Resolvido** (Fase 122) | `tenant-scoping-fase122.test.ts` (6) |
| AUD-121-002 | Fase 121 | Pipeline acessível no BASICO | P1 | Regra comercial inefetiva | — | `pipeline/page.tsx` | Gate duplo `crm`+`pipeline` | ✅ **Resolvido** (Fase 122) | `pipeline.test.ts`, E2E |
| AUD-121-003 | Fase 121/122 | 11 módulos decorativos | P2 | Nenhum (confirmado sem interface enganosa) | Decisão comercial | `08-MODULOS-COMERCIAIS.md` (Fase 122/124) | Gating ou remoção | 🟡 **Parcial** — Pipeline resolvido; 9 restantes classificados C (opcional) | — |
| AUD-121-004 | Fase 121 | Exclusão de organização sem teste dedicado | P1 | Risco de qualidade em operação irreversível | — | `organization-delecao.test.ts` | Criar suíte dedicada | ✅ **Resolvido** (Fase 122) | 9 testes |
| AUD-121-005 | Fase 121 | Divergência de valores de plano entre scripts | P1 | Risco de desabilitar módulo em produção sem aviso | — | `seed.ts` vs `reconciliar-planos-p9.ts` | Fonte única (`plan-catalog.ts`) | ✅ **Resolvido** (Fase 122) + **3ª cópia encontrada e consolidada nesta fase** (`bootstrap-starter-p9.ts`) | `bootstrap-starter-p9.test.ts` (9) |
| AUD-121-006 | Fase 121 | Comissão configurável ausente | P1 | Diretriz comercial não atendida | — | `comissao.ts` | Infra + UI | ✅ **Resolvido** (infra Fase 122, UI Fase 124) | 15+2 testes |
| AUD-121-007 | Fase 121 | Rate limiting fail-open sem Upstash | P2 | Login/upload sem proteção se a variável faltar em produção | Confirmação operacional | `kv-store.ts` | Confirmar env var em produção | 🔴 **Pendente operacional** | — |
| AUD-121-008 | Fase 121 | EXIF/GPS não removido (compressão off) | P2 | Privacidade, enquanto 120-B não é ativada | Validação visual | `property-image-limits.ts` | Ativar após validação | 🔴 **Pendente** (depende de dado real) | 13 testes de compressão aprovados |
| AUD-121-009 | Fase 121 | CSRF ausente em rotas REST | P2 | Risco reduzido por `sameSite=lax` | Decisão de arquitetura | `/api/admin/*` | Token dedicado | 🔴 **Pendente** (não bloqueante) | — |
| AUD-121-010 | Fase 121 | Visão de equipe no CRM sem segregação por responsável | P2 | Qualquer membro com CRM vê todas as negociações | Decisão de produto | `authorization.ts` | Filtro por responsável | 🔴 **Pendente** (não bloqueante) | — |
| AUD-121-011 | Fase 121 | Domínio customizado não testado contra CNAME real | P3 | Risco só ao primeiro cliente com domínio próprio | Acesso a infraestrutura real | `proxy.ts` | Testar com domínio real | 🔴 **Pendente** (não bloqueante) | — |
| AUD-121-012 | Fase 121 | Exclusão real de imóvel ausente na UI | P3 | Nenhum (só mudança de status) | Decisão de produto | `imoveis/actions.ts` | Confirmar se é intencional | 🔴 **Pendente** (não bloqueante) | — |
| AUD-121-016 | Fase 120/121 | Credencial Neon exposta 2x | P0 operacional | Risco de segurança real e atual | Decisão do proprietário | Memória persistente | Rotacionar | 🔴 **Pendente** — adiada por decisão explícita, registrada novamente | — |
| AUD-121-017 | Fase 121/122 | Billing sem integração | P2 | Bloqueia só autoatendimento pago | Decisão comercial + provedor | `billing/provider.ts` | Matriz de decisões | 🟡 **Arquitetura pronta**, integração pendente | 7 testes |
| AUD-121-019 | Fase 120 | 120-D/E não publicadas | P1 operacional | Outbox/inventário de órfãos não ativos em produção | Backup real + credencial rotacionada | Migration pendente | Publicar após pré-requisitos | 🔴 **Pendente** | Homologado localmente (3 cenários de migration) |
| AUD-121-020 | Fase 120 | Compressão (120-B) não ativada | P2 | Fotos sem compressão/EXIF removido em produção | Validação visual humana | Feature flag | Validar e ativar | 🔴 **Pendente** (não contornado) | 13 testes automatizados |
| PND-124-001 | Fase 124 | Limite de usuários não revalidado na aceitação de convite | P2 | Organização podia exceder o limite de assentos sem concorrência | — | `convite/[token]/actions.ts` | Revalidar no momento da ativação | ✅ **Resolvido nesta fase** | `convite-membro.test.ts` (novo teste) |
| PND-126-001 | Fase 126 (achado novo) | 3ª cópia divergente do STARTER (`bootstrap-starter-p9.ts`) | P2 | Risco de divergência futura, idêntico ao AUD-121-005 | — | `scripts/bootstrap-starter-p9.ts` | Consolidar em `plan-catalog.ts` | ✅ **Resolvido nesta fase** | `bootstrap-starter-p9.test.ts` (9, revalidados) |
| PND-126-002 | Fase 121/124/126 | Imobiliária Demo sem infraestrutura de isolamento (flag/e-mail) | P2 | Bloqueia criação futura segura | Nenhuma — preparado localmente | `prisma/schema.prisma`, `email.ts` | `isDemo` + gate de e-mail + filtro de listagem | ✅ **Resolvido nesta fase** (infraestrutura; organização real NÃO criada) | 3 testes novos + verificação direta de filtro |

## Pendências remanescentes, por severidade

| Severidade | Quantidade | IDs |
|---|---|---|
| P0 (operacional) | 1 | AUD-121-016 |
| P1 (operacional) | 1 | AUD-121-019 |
| P2 | 6 | AUD-121-003 (parcial), 007, 008, 009, 010, 017 (parcial) |
| P3 | 2 | AUD-121-011, 012 |

**Nenhum P0 ou P1 técnico permanece sem tratamento.** O único P0 é operacional (credencial exposta, decisão do proprietário) e o único P1 é operacional (publicação de 120-D/E, dependente do P0).

## Não reclassificado para concluir a fase

AUD-121-016 e AUD-121-019 permanecem nas severidades originais (P0/P1) — nenhum foi rebaixado. Eles são "operacionais" não porque sejam menos graves, mas porque sua resolução depende de uma ação que esta fase não está autorizada a executar (rotação de credencial real, publicação em produção).
