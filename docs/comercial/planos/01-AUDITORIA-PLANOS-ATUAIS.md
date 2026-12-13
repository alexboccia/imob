# 01 — Auditoria dos planos atuais

**Método**: leitura direta do schema Prisma, código de entitlements, seeds, scripts de reconciliação e UI administrativa. **Nenhum acesso a produção** — tudo que depende do banco real está marcado NÃO VERIFICADO.

## 1. Schema — modelos envolvidos

- `Module` (`prisma/schema.prisma:2179-2189`) — catálogo de módulos (`code`, `name`, `active`), ex.: `core`, `properties`, `crm`, `leads`, `pipeline`, `agenda`, `relatorios`, `email`, `whatsapp`, `custom-domain`.
- `Plan` (`schema.prisma:2197-2216`) — `code` (único, imutável após criação), `name`, `description`, `priceMonthlyCents`, `active`, `isTrial`, `trialDays`.
- `PlanModule` (`schema.prisma:2218-2229`) — liga `Plan`↔`Module`, com `enabled: Boolean`. **Existe de fato** — é um mecanismo de habilitação de funcionalidade inteira, separado e distinto dos limites numéricos.
- `PlanLimit` (`schema.prisma:2231-2240`) — `planId`+`feature` (string livre) + `limit: Int?` (null = ilimitado).
- `Organization.priceMonthlyCentsOverride` e `Organization.limitOverrides` (`OrganizationLimitOverride`, `schema.prisma:2254-2265`) — condição negociada por imobiliária, independente do catálogo, sobrevive a troca de plano (sem `planId` na tabela, por design documentado no próprio schema).

**Conclusão**: existem DOIS mecanismos de controle por plano, estruturalmente separados — módulos (on/off, `PlanModule`) e limites numéricos (`PlanLimit`). Isso é relevante porque a Fase 114 só deu interface administrativa a um dos dois (ver §4).

## 2. Features com limite numérico hoje

Única fonte de verdade: `FEATURES_EDITAVEIS_PLANO` em `src/lib/plan-schema.ts:51` — exatamente 4 features, nenhuma outra:

- `PROPERTIES` — imóveis (contagem por status ativo: DRAFT/AVAILABLE/RESERVED).
- `PHOTOS_PER_PROPERTY` — fotos por imóvel (comparação "substitui tudo", não incremental).
- `USERS` — usuários da organização.
- `CRM_CLIENTS` — clientes (Person) cadastrados.

## 3. Enforcement real no backend — achado central da auditoria

**Todas as 4 features acima são de fato aplicadas no backend**, não apenas exibidas na interface:

| Feature | Onde é checado | Mecanismo |
|---|---|---|
| PROPERTIES | `src/app/app/imoveis/actions.ts:108` (`criarImovel`) | `verificarLimiteImoveis` — conta-depois-cria (duas queries separadas, fragilidade de corrida já conhecida, não corrigida) |
| PHOTOS_PER_PROPERTY | `src/app/app/imoveis/actions.ts:112` e `:273` | `verificarLimiteFotos` — comparação síncrona contra a lista completa de mídia submetida |
| USERS | `src/app/app/usuarios/actions.ts:117` | `verificarLimiteUsuarios`, antes de criar convite/membro |
| CRM_CLIENTS | `src/app/app/clientes/actions.ts:200-211` | Checagem inline dentro de uma transação Postgres com **advisory lock** (`pg_advisory_xact_lock`) — única das 4 que já fecha a corrida conta-depois-cria |

**Nenhum limite "de papel" foi encontrado** — ou seja, nenhuma das 4 features tem um limite que existe no schema/seed/UI sem checagem real no backend. Isto é uma resposta NEGATIVA (nenhum risco encontrado) à pergunta mais importante da Parte 4 do briefing.

## 4. Achado real não solicitado explicitamente, mas relevante: módulos não são editáveis pela UI

- A UI de planos (`/platform/plans/nova`, `/platform/plans/[id]/editar`) só edita nome, descrição, preço, trial e os 4 limites numéricos acima. **Nunca toca em `PlanModule`.**
- `criarPlano` (`src/app/platform/plans/nova/actions.ts:44-65`) cria o `Plan` e as 4 linhas de `PlanLimit`, mas **zero linhas de `PlanModule`**.
- `hasModule()`/`moduloHabilitado()` (`src/lib/entitlements.ts:51-57,115-121`) é **fail-closed**: se não existe linha `PlanModule` para aquele (plano, módulo), o módulo é tratado como **desabilitado**, nunca habilitado por omissão.
- **Consequência prática**: um plano criado hoje pela interface do Super Admin nasce com TODOS os módulos desligados — inclusive `crm` — e não existe nenhuma tela para ligar um módulo depois. A única forma de habilitar módulos para um plano hoje é escrita direta no banco (ex.: um script como `scripts/reconciliar-planos-p9.ts`, nunca pela aplicação rodando).
- **Isto é uma lacuna real da Fase 114**, não coberta pelo briefing desta fase, e fica registrada como proposta em `09-DECISOES-PENDENTES.md` — nenhuma correção foi feita aqui, por instrução explícita de não alterar código nesta fase.

## 5. Valores dos planos — seed e script de reconciliação (NÃO é produção)

`prisma/seed.ts:389-439` (create-if-missing, nunca sobrescreve um plano já existente):

| Plano | Preço mensal | Trial | Módulos habilitados | PROPERTIES | USERS | PHOTOS_PER_PROPERTY | CRM_CLIENTS |
|---|---:|---|---|---:|---:|---:|---:|
| STARTER | R$ 0 | Sim, 14 dias | core, properties, crm | 10 | 1 | 5 | 100 |
| BASICO | R$ 99,00 | Não | core, properties, crm | 50 | 1 | 10 | 500 |
| PRO | R$ 249,00 | Não | core, properties, crm, leads, pipeline, agenda, relatorios, email, whatsapp, custom-domain | 250 | 5 | 20 | 5.000 |
| PREMIUM | R$ 499,00 | Não | **todos** os módulos do catálogo | 1.000 | 15 | 40 | **ilimitado** (null) |

`scripts/reconciliar-planos-p9.ts:22-51` — script avulso de correção pontual (não roda automaticamente, comentário explícito exige a mesma autorização controlada de uma migration de produção), com valores **idênticos** aos do seed para BASICO/PRO, e PREMIUM com todos os módulos habilitados.

**NÃO VERIFICADO contra produção real**: estes são os valores que os SCRIPTS produziriam se executados. Não há garantia de que (a) o `reconciliar-planos-p9.ts` já rodou em produção, ou (b) nenhum Super Admin já editou preço/limites manualmente depois via `/platform/plans/[id]/editar` (o que é perfeitamente possível e não deixaria rastro nos scripts, só no `PlatformAuditLog`). Confirmar os valores reais exigiria acesso de leitura ao banco de produção, não disponível nesta sessão.

## 6. Overrides por organização e histórico de auditoria

- `priceMonthlyCentsOverride` e `OrganizationLimitOverride` são editáveis via `/platform/organizations/[id]` (`OverridesForm.tsx`, `atualizarOverrides` em `actions.ts:292-372`), com 3 modos por feature (PADRÃO/ILIMITADO/PERSONALIZADO) e justificativa textual opcional.
- Toda mudança é auditada em `PlatformAuditLog` com 4 tipos de ação confirmados: `PLAN_CREATED`, `PLAN_UPDATED`, `PLAN_CHANGED` (troca de plano de uma organização), `PLAN_OVERRIDE_UPDATED`. Visível em `/platform/audit`.
- **Não existe** tipo de auditoria para mudança de `PlanModule` — consistente com o achado do §4 (não há UI que gere essa mudança).

## 7. CRM como módulo (não como limite)

- CRM é controlado pelo módulo `"crm"` (`PlanModule`), não por um `PlanLimit` com valor 0. `CRM_CLIENTS` controla a CONTAGEM de clientes, não o acesso ao CRM em si — são dois controles independentes.
- Gating consistente em dezenas de pontos (páginas e Server Actions), tanto a nível de página (redirect) quanto de ação (rejeita a mutação) — padrão de defesa em profundidade, não apenas esconder um link na UI.
- Confirmado pelo seed de teste (`prisma/seed-e2e.ts:522-528`): existe um plano `E2E-BASICO` com CRM explicitamente desabilitado, usado para testar esse gating — ou seja, o próprio produto já reconhece e testa a possibilidade de um "básico sem CRM", mesmo que o BASICO real do seed de produção tenha CRM habilitado.
