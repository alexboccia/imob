# 02 — Inventário completo de funcionalidades

Status: **IMPLEMENTADA** (completa, com evidência real) | **PARCIAL** (existe mas incompleta/depende de passo manual) | **AUSENTE** (não existe) | **NÃO CONFIRMADA** (indício no código, não totalmente verificado).

## Gestão de imóveis

| Funcionalidade | Status | Evidência | Testes | Gating de plano | Risco |
|---|---|---|---|---|---|
| Cadastro/edição (CRUD) | IMPLEMENTADA | `src/app/app/imoveis/{page,novo,[id]}.tsx`, `actions.ts` | `tests/e2e/ficha-imovel-secoes.spec.ts`, `tests/integration/imovel-precos.test.ts` | Sim — PROPERTIES | Nenhum relevante |
| Fotos/galerias | IMPLEMENTADA | R2 (`src/lib/r2.ts`), validação (`src/lib/upload-validation.ts`) | `tests/e2e/materiais-imovel.spec.ts` | Sim — PHOTOS_PER_PROPERTY | Nenhum |
| Status do imóvel | IMPLEMENTADA | enum `PropertyStatus` (DRAFT/AVAILABLE/RESERVED/SOLD/RENTED/INACTIVE), `PropertyStatusHistory` | — | Indireto (via PROPERTIES) | **Não existe "ARQUIVADO" como valor distinto** — o estado equivalente é `INACTIVE`; evitar essa palavra em material comercial |
| Publicação no site público | IMPLEMENTADA | ficha pública filtra estritamente `status=AVAILABLE` | — | Indireto | Nenhum campo de "publicado" separado do status |
| Busca e filtros (admin + público) | IMPLEMENTADA | `src/app/[orgSlug]/imoveis/page.tsx`, `src/app/app/imoveis/page.tsx` | Não localizado teste dedicado de filtro público | — | Cobertura de teste do filtro público é NÃO CONFIRMADA |
| Gerador de divulgação (anúncio/criativo) | IMPLEMENTADA — **NÃO é IA** | `src/lib/anuncio-imovel.ts` + `anuncio-imovel-render.ts` (sharp + SVG, 100% determinístico) | `src/lib/anuncio-imovel.test.ts`, `tests/e2e/anuncio-imovel.spec.ts` | **Nenhum** — não está em `FEATURES_EDITAVEIS_PLANO` | **Qualquer plano gera criativos ilimitados hoje — sem controle de custo/uso** |

## CRM

| Funcionalidade | Status | Evidência | Testes | Gating de plano | Risco |
|---|---|---|---|---|---|
| Cadastro de clientes (Person) | IMPLEMENTADA | `model Person`, `src/app/app/clientes/actions.ts` | `tests/e2e/relacionar-cliente-imovel.spec.ts` | Sim — CRM_CLIENTS | Nenhum |
| Captura de leads | IMPLEMENTADA | formulário de contato, "anuncie seu imóvel", `model LeadCapture` (identidade ambígua) | `tests/integration/posse-lead.test.ts` | Via módulo `crm` | Nenhum |
| Pipeline de negociações | IMPLEMENTADA via `PropertyInterest` | `model PropertyInterest` + stages/participantes/pagamentos/histórico | `tests/integration/pipeline.test.ts` | Via módulo `crm`/`pipeline` | `Deal`/`DealPerson` são **código morto confirmado** (zero `.create()` fora de limpeza/fixtures) — nunca apresentar como feature entregue |
| Histórico de contatos/interações | IMPLEMENTADA | `model Interaction` | — | Via módulo `crm` | Nenhum |
| Agenda e visitas | IMPLEMENTADA | `model ScheduledActivity` | — | Via módulo `agenda` | Nenhum |
| Distribuição de leads entre corretores | **AUSENTE automação** | nenhuma ocorrência de round-robin/rodízio automático; existe só atribuição/transferência **manual** por quem tem papel de gestão (`PAPEIS_DISTRIBUICAO_LEAD`) | `tests/integration/posse-lead.test.ts` | — | **Material comercial nunca deve dizer "distribuição automática"** |
| Permissões por usuário | IMPLEMENTADA (RBAC por conjuntos fixos) | `enum OrganizationRole`, `src/lib/authorization.ts` | — | — | `model Permission`/`RolePermission` existem no schema como infra preparada, **NÃO CONFIRMADA** como usada em runtime (padrão dominante é conjunto fixo via `temPapel()`) |
| Relatórios/indicadores | IMPLEMENTADA | `src/app/app/analytics/`, `src/lib/analytics-comercial.ts` | `src/lib/analytics-comercial.test.ts` | Via módulo `relatorios` | Nenhum |

## Marketing

| Funcionalidade | Status | Evidência | Testes | Gating de plano | Risco |
|---|---|---|---|---|---|
| Geração de textos/materiais via IA | **AUSENTE — confirmado** | zero ocorrência de SDK/API de IA/LLM em todo `src/` (grep exaustivo) | — | — | **Crítico**: nenhum material comercial pode afirmar "gerado por IA" |
| Controle de créditos de geração | **AUSENTE** (model não usado) | `model AiUsage` existe no schema, zero uso real em `src/app`/`src/lib` | — | — | É dívida/infraestrutura preparada, não feature entregue |
| Integrações com plataformas externas (Instagram/Facebook Ads, WhatsApp Business API) | **AUSENTE** | WhatsApp só via link `wa.me`, nunca API; nenhuma integração de Ads encontrada | — | — | `model PortalListing` existe no schema — **NÃO CONFIRMADA** integração ativa (não investigado em profundidade nesta rodada) |

## Site público

| Funcionalidade | Status | Evidência | Testes | Gating de plano | Risco |
|---|---|---|---|---|---|
| Site por imobiliária | IMPLEMENTADA | `src/app/[orgSlug]/**` | — | — | Nenhum |
| Personalização (branding) | IMPLEMENTADA, deliberadamente limitada | `model OrganizationBranding` — catálogo fixo de temas, não CSS livre | — | — | Limitação é decisão de produto documentada, não lacuna |
| Listagem, contato, SEO (sitemap/robots/metadata) | IMPLEMENTADA | `src/app/sitemap.ts`, `src/app/robots.ts`, `generateMetadata` em praticamente toda página pública | — | — | Nenhum |
| Blog | **AUSENTE — confirmado** | zero ocorrência de rota/model de blog | — | — | Diferencial real ausente (ver `05-GAPS-COMPETITIVOS.md`) |
| Domínio personalizado | **PARCIAL** | `model OrganizationDomain` sofisticado no código, mas comentário do próprio schema confirma etapa manual de certificado na DigitalOcean (P.10.4), não necessariamente concluída fim-a-fim | — | — | Tratar como "disponível tecnicamente, ativação manual" — nunca como self-service automático |

## Administração

| Funcionalidade | Status | Evidência | Testes | Gating de plano | Risco |
|---|---|---|---|---|---|
| Gestão de usuários | IMPLEMENTADA | `src/app/app/usuarios/**` | `tests/e2e/usuarios.spec.ts` | Sim — USERS | Nenhum |
| Gestão de planos/preços | IMPLEMENTADA (Fase 114) | `src/app/platform/plans/**` | `src/lib/plan-schema.test.ts` | — | Ver `01-AUDITORIA-PLANOS-ATUAIS.md` §4 (módulos não editáveis pela UI) |
| Limites por organização (overrides) | IMPLEMENTADA | `model OrganizationLimitOverride` | — | — | Nenhum |
| Comissões configuráveis | **Confirmado como valor manual, nunca percentual persistido** | `src/lib/comissao.ts` (comentário de auditoria extenso) | `src/lib/participacao-comissao.test.ts` | — | Nunca anunciar como "percentual configurável por imobiliária" |
| Suporte (telefone da plataforma) | IMPLEMENTADA (Fase 112) | `src/lib/plataforma-suporte*.ts` | `tests/integration/plataforma-suporte.test.ts` | — | Nenhum |

## Resumo — features SEM qualquer controle de plano hoje

Confirmado por ausência em `FEATURES_EDITAVEIS_PLANO` (`src/lib/plan-schema.ts:51`): geração de criativos de marketing, agendamentos/agenda, analytics/relatórios, domínio personalizado (o tipo existe mas não há feature de plano controlando quem pode ter CUSTOM), empreendimentos (`Development`), volume de interações/histórico. Hoje esses recursos são controlados apenas pelo módulo (on/off por plano), nunca por quantidade.
