# 03 — Matriz atual por plano (BASICO / PRO / PREMIUM)

**Fonte**: `prisma/seed.ts:389-439` (create-if-missing) e `scripts/reconciliar-planos-p9.ts:22-51` (correção pontual, valores idênticos para BASICO/PRO, PREMIUM com todos os módulos). **NÃO VERIFICADO contra o banco de produção real** — ver ressalva completa em `01-AUDITORIA-PLANOS-ATUAIS.md` §5. Se um Super Admin já editou algum desses valores via `/platform/plans/[id]/editar`, a produção pode divergir desta tabela sem deixar rastro nos scripts (só em `PlatformAuditLog`).

| Informação | STARTER (trial) | BASICO | PRO | PREMIUM |
|---|---|---|---|---|
| Preço mensal (catálogo) | R$ 0 | **R$ 99,00** | **R$ 249,00** | **R$ 499,00** |
| Trial | Sim, 14 dias | Não | Não | Não |
| Limite de imóveis (PROPERTIES) | 10 | **50** | **250** | **1.000** |
| Limite de usuários (USERS) | 1 | **1** | **5** | **15** |
| Fotos por imóvel (PHOTOS_PER_PROPERTY) | 5 | **10** | **20** | **40** |
| Clientes cadastrados (CRM_CLIENTS) | 100 | **500** | **5.000** | **ilimitado** (null) |
| Módulos habilitados | core, properties, crm | core, properties, crm | core, properties, crm, leads, pipeline, agenda, relatorios, email, whatsapp, custom-domain | **todos** os módulos do catálogo |
| Recursos bloqueados (por módulo ausente) | leads, pipeline, agenda, relatórios, email, whatsapp, domínio personalizado | leads, pipeline, agenda, relatórios, email, whatsapp, domínio personalizado | nenhum (todos os módulos "comerciais" habilitados) | nenhum |
| Overrides permitidos | Sim (mecanismo é por organização, não por plano — qualquer organização em qualquer plano pode receber override) | Sim | Sim | Sim |

## Observações importantes

1. **BASICO já inclui o módulo `crm` no catálogo atual** — ou seja, hoje CRM não é um diferencial de plano superior, é uma base comum a todos os planos pagos (e até ao trial STARTER). Isso é um dado concreto para a decisão da Parte 7 do briefing ("é mais competitivo oferecer CRM no BASICO?") — a resposta hoje já é SIM, por configuração vigente do seed.
2. **Pipeline, agenda e relatórios ficam de fora do BASICO** — mesmo com CRM básico habilitado, o cliente do plano BASICO não tem pipeline de negociação, agenda nem analytics, só cadastro de clientes/leads e propriedades. Isso é uma segmentação real por módulo, não só por limite numérico.
3. A tabela de "recursos bloqueados" é derivada apenas da lista de módulos — **nenhum recurso adicional (criativos de marketing, blog, domínio self-service, etc.) é controlado por plano hoje**, porque essas features não têm nem módulo nem limite associado (ver `02-INVENTARIO-FUNCIONALIDADES.md`).
4. Nenhum valor desta tabela foi alterado nesta fase — auditoria pura, confirme com o Super Admin os valores reais em produção antes de qualquer decisão comercial baseada nela.
