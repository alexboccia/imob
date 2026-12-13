# 14 — Registro de achados (Fase 121)

Convenção: cada achado tem identificador único `AUD-121-NNN`. Severidade: P0 crítico, P1 bloqueante para lançamento, P2 correção recomendada, P3 melhoria futura. Status: confirmado (evidência direta de código/teste), provável (evidência indireta), não verificável (sem acesso suficiente).

Nenhum achado abaixo foi corrigido nesta fase — auditoria é somente leitura, conforme restrição do briefing.

---

## AUD-121-001 — Modelos de tenant fora da guarda automática de isolamento

**Categoria:** Segurança · **Severidade:** P1 · **Status:** confirmado

**Evidência:** `src/lib/prisma.ts:19-50` (lista `TENANT_SCOPED_MODELS`), comparada ao schema completo.

**Impacto:** `Development`, `PropertyAnalyticsEvent`, `PropertyInterestOffer`, `PropertyInterestParticipant`, `PropertyInterestParticipantPayment` e `PropertyPresentationMaterial` têm `organizationId` mas não estão na extensão Prisma que injeta e exige esse filtro automaticamente. Um novo call site que esquecer `organizationId` no `where` não lança erro — simplesmente roda sem escopo de tenant, silenciosamente. Nenhuma exploração real foi encontrada (todos os call sites auditados hoje passam `organizationId` manualmente), mas o sistema depende 100% de disciplina manual para esses 6 modelos, incluindo dados sensíveis (comissões/pagamentos de negociação).

**Recomendação:** Adicionar os 6 modelos a `TENANT_SCOPED_MODELS`. Não incluir os modelos exclusivos de plataforma (`PlatformOperator`, `PlatformAuditLog`, `PlatformSettings`, `PlatformStorageCleanupTask`), que são cross-tenant por desenho.

**Dependências:** Nenhuma externa — mudança de código pura, sem migration.

**Esforço:** Pequeno — adicionar 6 strings a um array e rodar a suíte de testes para confirmar que nenhum call site legítimo de plataforma depende de bypass nesses modelos.

---

## AUD-121-002 — Regra comercial "Pipeline fora do BASICO" não aplicada no código

**Categoria:** Comercial · **Severidade:** P1 · **Status:** confirmado (achado por dois agentes de auditoria independentes)

**Evidência:** `src/app/app/pipeline/page.tsx:94`, `src/app/app/layout.tsx:44` checam `hasModule(organizationId, "crm")`; `prisma/seed.ts:240` e `scripts/reconciliar-planos-p9.ts:22-49` definem um módulo `"pipeline"` distinto, habilitado só a partir do PRO. O BASICO tem `"crm"` habilitado, então a tela de Pipeline fica acessível também no BASICO.

**Impacto:** Diferenciação comercial pretendida entre planos não existe de fato — qualquer organização BASICO acessa o Pipeline completo sem bloqueio, nem em UI nem em backend.

**Recomendação:** Trocar `hasModule(organizationId, "crm")` por `hasModule(organizationId, "pipeline")` nos dois pontos citados.

**Dependências:** Decisão de negócio confirmando que a intenção original (Pipeline fora do BASICO) ainda é válida.

**Esforço:** Pequeno — troca de uma string em 2 arquivos, com teste de regressão.

---

## AUD-121-003 — 11 de 17 módulos do catálogo comercial são decorativos

**Categoria:** Comercial · **Severidade:** P1 · **Status:** confirmado

**Evidência:** `prisma/seed.ts:234-250` cadastra 17 módulos; busca por `hasModule(organizationId, "<modulo>")` em todo `src/` encontra uso real para apenas 4 (`crm`, `custom-domain`, `email-domain`, `email`). Os outros 11 (`leads`, `agenda`, `financeiro`, `marketing`, `ia`, `relatorios`, `integracoes`, `billing`, `portais`, `whatsapp`, `pipeline`) têm linhas `PlanModule` no banco (habilitado/desabilitado por plano) sem nenhum código lendo esse valor.

**Impacto:** A matriz comercial de diferenciação por módulo entre BASICO/PRO/PREMIUM é, na prática, só real para 4 recursos. Qualquer expectativa comercial de que "PRO/PREMIUM tem mais módulos" além do CRM/domínio/e-mail não corresponde ao comportamento real do produto.

**Recomendação:** Decidir, por módulo: (a) implementar o gating real no código correspondente, ou (b) remover a diferenciação fictícia do catálogo até que a feature exista.

**Dependências:** Depende de qual desses 11 módulos tem feature real implementada hoje (ver `03-INVENTARIO-FUNCIONAL.md`) vs. puramente planejada.

**Esforço:** Médio — varia por módulo; alguns (ex. "pipeline") são só uma troca de string (ver AUD-121-002), outros (ex. "billing", "integracoes") não têm feature correspondente implementada ainda.

---

## AUD-121-004 — Exclusão de organização sem teste de integração dedicado

**Categoria:** Qualidade · **Severidade:** P1 · **Status:** confirmado

**Evidência:** `deletarOrganization` em `src/app/platform/organizations/[id]/actions.ts:397-505` — busca por "deletarOrganization" em `tests/` e `src/` não retorna nenhum teste de integração dedicado.

**Impacto:** A operação mais destrutiva e irreversível do sistema (hard delete em cascata de uma organização inteira, incluindo clientes/negociações/imóveis) não tem cobertura automatizada que comprove a transação, a ordem de cascata, a criação da tarefa de limpeza de storage, ou a preservação de `User`.

**Recomendação:** Criar teste de integração cobrindo: confirmação de slug, criação da `PlatformStorageCleanupTask` antes do delete, ordem de cascata sem erro de FK, preservação de `User` fora da organização, e rollback completo se qualquer passo falhar.

**Dependências:** Nenhuma.

**Esforço:** Médio — teste de integração com fixture completa (organização com dados em múltiplas tabelas).

---

## AUD-121-005 — Divergência entre preços/limites propostos e os reais no código, e dois conjuntos de valores conflitantes no próprio código

**Categoria:** Comercial · **Severidade:** P1 · **Status:** confirmado

**Evidência:** `prisma/seed.ts:280-320` (valores de criação originais) vs. `scripts/reconciliar-planos-p9.ts:22-51` (valores "V1 aprovados", que sobrescrevem via script manual, não migration versionada — sem evidência de execução confirmada em produção). Configuração real atual (reconciliada): preços R$99/249/499; proposta em estudo: R$99/199/349. Limite de imóveis real 50/250/1000; proposta 150/500/1500. Usuários real 1/5/15; proposta 3/8/20.

**Impacto:** (a) A proposta reduz os preços de PRO/PREMIUM em relação ao que está hoje configurado — decisão de negócio significativa, não técnica. (b) O limite de 1 usuário no BASICO real é inviável para "equipe pequena". (c) Existem dois "fontes de verdade" conflitantes dentro do próprio repositório, risco de confusão operacional sobre qual valor está de fato ativo em produção.

**Recomendação:** Decisão comercial explícita sobre qual conjunto de valores aplicar; consolidar em uma única fonte de verdade (preferencialmente o próprio banco via painel de planos, não scripts manuais paralelos).

**Dependências:** Decisão do proprietário/comercial — não é uma correção técnica.

**Esforço:** Pequeno tecnicamente (editar planos via `/platform/plans`); médio em termos de decisão de negócio.

---

## AUD-121-006 — Comissão configurável por imobiliária não existe

**Categoria:** Comercial · **Severidade:** P1 · **Status:** confirmado (por comentário de auditoria do próprio time em `src/lib/comissao.ts:1-30`)

**Evidência:** Nenhum percentual/taxa de comissão configurável em `Organization`, `OrganizationSettings`, `Property`, `PropertyInterest` ou `OrganizationMember`. O model `Deal` (que teria `commission`) é código morto. O único valor relacionado é `commissionValue` em `PropertyInterest`, um número manual por negócio, não uma taxa configurável.

**Impacto:** Diretriz de negócio explícita do briefing ("a regra ou percentual de comissão deve ser configurável individualmente por imobiliária") não está implementada — gap de produto real, não de interface.

**Recomendação:** Desenhar e implementar campo de configuração de comissão por organização (feature nova, fora do escopo de só editar `PlanLimit`).

**Dependências:** Decisão de produto sobre o modelo de comissão (percentual fixo? por tipo de negócio? por corretor?).

**Esforço:** Grande — nova feature, não um ajuste de configuração existente.

---

## AUD-121-007 — Rate limiting falha aberto se Upstash não estiver configurado em produção

**Categoria:** Infraestrutura · **Severidade:** P2 · **Status:** confirmado (comportamento), não verificável (se Upstash está de fato configurado em produção hoje)

**Evidência:** `src/lib/kv-store.ts:74-84` — `obterKvStore()` retorna `null` sem erro se as env vars do Upstash não estiverem presentes; todo chamador (`rate-limit.ts`) simplesmente pula a checagem quando o store é `null`.

**Impacto:** Login (`/app` e `/platform`), upload e formulários públicos ficam sem qualquer limite de tentativas se essa variável não estiver configurada em produção — decisão de design deliberada (fail-open em vez de derrubar o sistema por dependência externa fora do ar), mas precisa confirmação operacional.

**Recomendação:** Confirmar nas variáveis de ambiente reais da DigitalOcean que `UPSTASH_REDIS_REST_URL`/`UPSTASH_REDIS_REST_TOKEN` estão configuradas antes do lançamento comercial.

**Dependências:** Acesso ao painel da DigitalOcean (verificação operacional, não técnica).

**Esforço:** Pequeno — é uma checagem de configuração, não uma mudança de código.

---

## AUD-121-008 — EXIF/GPS não removido das fotos de imóvel enquanto a compressão (120-B) estiver desativada

**Categoria:** Segurança/Dados · **Severidade:** P2 · **Status:** confirmado

**Evidência:** `src/app/api/admin/upload/route.ts:180`, `src/lib/property-image-limits.ts:37-39` — reencode (que remove EXIF como efeito colateral) só ocorre se `PROPERTY_IMAGE_COMPRESSION_ENABLED === "true"`, desativado por padrão.

**Impacto:** Fotos de imóvel enviadas hoje em produção podem conter metadados de geolocalização original do dispositivo que capturou a foto — risco de privacidade para quem fotografou (corretor ou proprietário), não para o visitante do site.

**Recomendação:** Já conhecida e documentada como pendência da Fase 120 — validação visual humana antes de ativar a flag (ver `06-IMAGENS-R2.md`). Nenhuma ação nova requerida aqui além do já planejado.

**Dependências:** Validação visual com fotos reais autorizadas (já registrada como bloqueante da Fase 120).

**Esforço:** Já dimensionado na Fase 120 — não é esforço novo desta auditoria.

---

## AUD-121-009 — Rotas REST autenticadas sem token CSRF dedicado

**Categoria:** Segurança · **Severidade:** P2 · **Status:** confirmado

**Evidência:** `src/app/api/admin/*` dependem de `auth()` (sessão JWT via cookie `sameSite: "lax"`), sem token CSRF explícito validado.

**Impacto:** Risco reduzido pelo `sameSite=lax` (já bloqueia a maioria dos POSTs cross-site automáticos de formulário), mas não é defesa em profundidade completa comparada a Server Actions (que têm proteção nativa do Next.js).

**Recomendação:** Avaliar adicionar verificação de `Origin`/token dedicado nas rotas REST autenticadas mais sensíveis (upload, admin), seguindo o padrão já usado em `/api/analytics/evento` (`mesmaOrigem()`).

**Dependências:** Nenhuma.

**Esforço:** Pequeno a médio, por rota.

---

## AUD-121-010 — Visão de equipe no CRM não restringe acesso aos dados, só a agregação

**Categoria:** Segurança/UX · **Severidade:** P2 · **Status:** confirmado (dívida assumida pelo próprio time em comentário de código)

**Evidência:** `src/lib/authorization.ts`, bloco `PAPEIS_VISAO_EQUIPE` — controla quem vê a visão agregada da equipe, mas qualquer membro com módulo CRM habilitado já vê todas as negociações da organização, independente de papel.

**Impacto:** Um corretor comum pode ver negociações de outros corretores da mesma organização, mesmo sem papel de gestão — não é vazamento cross-tenant, é ausência de segregação por responsável dentro do próprio tenant.

**Recomendação:** Avaliar se isso é aceitável para o modelo de negócio (equipes pequenas podem preferir transparência total) ou se precisa de filtro por `responsavel`/`atribuido` antes do lançamento para imobiliárias maiores.

**Dependências:** Decisão de produto.

**Esforço:** Médio.

---

## AUD-121-011 — Domínio customizado por Host header não testado contra CNAME real

**Categoria:** Infraestrutura · **Severidade:** P2 · **Status:** confirmado (ausência de teste), não verificável (comportamento real contra DNS de produção)

**Evidência:** `src/proxy.ts:81-90`, comentário do próprio código assinala que a resolução de tenant por `Host` header ainda não foi validada contra domínio customizado real em produção.

**Impacto:** Primeira imobiliária que configurar um CNAME próprio pode expor um comportamento não testado.

**Recomendação:** Testar com um domínio real (de teste) antes de oferecer essa feature a clientes pagantes.

**Dependências:** Um domínio de teste configurável.

**Esforço:** Pequeno — teste manual dirigido.

---

## AUD-121-012 — Não existe exclusão real de imóvel na interface do tenant

**Categoria:** Funcionalidade · **Severidade:** P3 · **Status:** confirmado

**Evidência:** Nenhuma função `excluirImovel`/`deletarImovel` encontrada em `src/app/app/imoveis/actions.ts` ou páginas relacionadas — ciclo de vida é só por `PropertyStatus`.

**Impacto:** Se o produto espera permitir exclusão definitiva de um imóvel pelo próprio corretor/admin da imobiliária, essa feature não existe — só mudança de status (DRAFT/AVAILABLE/RESERVED/SOLD/RENTED).

**Recomendação:** Confirmar com produto se isso é intencional (ciclo de vida por status é suficiente) ou se falta a feature.

**Dependências:** Decisão de produto.

**Esforço:** Médio, se decidido implementar (precisa seguir a mesma ordem banco-antes-de-R2 já estabelecida na Fase 120-C).

---

## AUD-121-013 — Ausência de teste E2E de responsividade para `/platform`

**Categoria:** Qualidade · **Severidade:** P3 · **Status:** confirmado

**Evidência:** `tests/e2e/admin-responsivo.spec.ts` existe para `/app`; busca não encontra equivalente para `/platform`.

**Impacto:** Baixo — `/platform` é majoritariamente usado por operadores internos, possivelmente sempre em desktop, mas essa decisão não está documentada.

**Recomendação:** Confirmar decisão (desktop-only é aceitável) ou criar teste equivalente.

**Dependências:** Nenhuma.

**Esforço:** Pequeno.

---

## AUD-121-014 — Uso de `waitForTimeout` em ~15 testes E2E

**Categoria:** Qualidade · **Severidade:** P3 · **Status:** confirmado

**Evidência:** Ocorrências em `tests/e2e/imoveis.spec.ts`, `usuarios.spec.ts`, `analytics-tracking.spec.ts`, `central-trabalho.spec.ts`, `site-publico.spec.ts` — todas com comentário justificando (debounce de UI conhecido), nenhuma "sem motivo".

**Impacto:** Estruturalmente mais exposto a flake sob variação de performance do ambiente do que `expect.poll`/`waitFor` sobre estado observável, mas não é a causa do flake real já observado (ver AUD-121-015).

**Recomendação:** Melhoria futura — substituir por espera sobre estado observável onde viável.

**Dependências:** Nenhuma.

**Esforço:** Pequeno, por teste.

---

## AUD-121-015 — Flake documentado em `site-publico.spec.ts` (execução conjunta E2E)

**Categoria:** Qualidade · **Severidade:** P3 · **Status:** confirmado

**Evidência:** `tests/e2e/site-publico.spec.ts` (~linha 763) — timeout de `page.goto` na execução conjunta de ~1497 testes sequenciais contra um único processo `next start` com teto de heap; teste reexecutado isoladamente passa em 840ms. Teste em si não depende de estado de outro teste.

**Impacto:** Nenhum risco de produção (não há 1497 testes rodando contra o mesmo processo em produção — é tráfego real distribuído). Risco residual é só para o pipeline de CI, podendo se repetir com mais frequência se a suíte continuar crescendo.

**Recomendação:** Considerar mover esse describe mais perto do início do shard, ou aumentar levemente o timeout de navegação só para ele. Melhoria de robustez de teste, não correção de bug de produto.

**Dependências:** Nenhuma.

**Esforço:** Pequeno.

---

## AUD-121-016 — Credencial de produção do Neon exposta duas vezes em chat, rotação ainda pendente

**Categoria:** Segurança · **Severidade:** P2 (operacional, não de código) · **Status:** confirmado

**Evidência:** Registrado em memória persistente (`memory/producao-segredos.md`), exposições em 2026-09-16 e 2026-10-13. Decisão explícita do proprietário: rotação adiada para a etapa final de preparação do lançamento.

**Impacto:** Risco de segurança real enquanto a credencial não for rotacionada — qualquer pessoa com acesso ao histórico desta conversa teria a senha de produção.

**Recomendação:** Rotacionar antes do lançamento comercial real (já no checklist da Fase 120, ver `16-CHECKLIST-DE-LANCAMENTO.md`).

**Dependências:** Acesso ao painel Neon + DigitalOcean.

**Esforço:** Pequeno tecnicamente, mas é pré-requisito de outras pendências (backup real, publicação de 120-D/E).

---

## AUD-121-017 — Ausência total de cobrança recorrente

**Categoria:** Comercial · **Severidade:** P1 · **Status:** confirmado

**Evidência:** Nenhuma referência a Stripe ou qualquer gateway de pagamento em `src/`, `prisma/`, `package.json` ou `.env.example`. Modelos `Subscription`/`Invoice`/`Payment`/`BillingEvent` existem mas só são usados para trial e troca manual de plano pelo Super Admin. `/app/assinatura` declara textualmente no próprio código: "não existe contratação dentro do produto ainda... a contratação ainda é feita com o nosso time."

**Impacto:** Não há upgrade/downgrade/cancelamento de plano self-service nem cobrança automatizada — todo o ciclo comercial pós-venda é manual, feito pelo time via Super Admin.

**Recomendação:** Esta é uma decisão de modelo de negócio (vendas assistidas vs. self-service), não necessariamente um defeito — mas deve ser reconhecida explicitamente como a realidade operacional do lançamento: cada nova imobiliária paga e tem o plano ativado manualmente.

**Dependências:** Decisão comercial sobre se self-service de billing é necessário para o lançamento ou para uma fase posterior.

**Esforço:** Grande, se decidido implementar integração de pagamento — fora do escopo razoável do lançamento inicial.

---

## AUD-121-018 — Configuração de deploy da DigitalOcean não versionada no repositório

**Categoria:** Infraestrutura · **Severidade:** P3 · **Status:** confirmado

**Evidência:** Nenhum `app.yaml`/Dockerfile encontrado; comentário em `ci.yml`/`migrate-deploy.ts` confirma que a configuração "vive no painel da DigitalOcean".

**Impacto:** Lacuna de rastreabilidade — mudanças na configuração de deploy (Job de pre-deploy, variáveis de ambiente, etc.) não aparecem em histórico de git.

**Recomendação:** Considerar exportar/documentar a configuração do App Platform periodicamente, ou migrar para `app.yaml` versionado se a DigitalOcean suportar o fluxo atual.

**Dependências:** Nenhuma.

**Esforço:** Médio.

---

## AUD-121-019 — Fase 120-D/E implementadas e testadas localmente, nunca publicadas

**Categoria:** Infraestrutura/Dados · **Severidade:** P1 (bloqueante para publicar, não bloqueante para lançar com o que já está em produção) · **Status:** confirmado

**Evidência:** `git status --short` confirma `prisma/schema.prisma`, a migration `20261013011821_add_platform_storage_cleanup_task/` e todos os arquivos de `src/lib/storage-cleanup.ts`, `orphan-inventory.ts`, `legacy-reprocess.ts`, `src/app/platform/storage-cleanup/**` como não commitados.

**Impacto:** A limpeza automática de storage R2 ao excluir uma organização (outbox pattern) e o inventário/reprocessamento de legado não estão ativos em produção — exclusões de organização hoje não disparam limpeza de storage real (a criação da `PlatformStorageCleanupTask` dentro de `deletarOrganization` também está no código não commitado).

**Recomendação:** Publicar (commit/push/deploy) quando autorizado, após backup real de produção validado (pré-requisito já estabelecido na Fase 120).

**Dependências:** Rotação de credencial, backup real validado (ver `16-CHECKLIST-DE-LANCAMENTO.md`).

**Esforço:** Pequeno tecnicamente (código já pronto), médio em coordenação operacional.

---

## AUD-121-020 — Compressão de imagens de imóvel (120-B) permanece desativada, pendente validação visual

**Categoria:** Dados/Performance · **Severidade:** P2 (relacionado a AUD-121-008) · **Status:** confirmado

**Evidência:** `PROPERTY_IMAGE_COMPRESSION_ENABLED` não setada como `"true"` — feature flag desligada por padrão, documentado no próprio código como pendente de validação visual humana.

**Impacto:** Fotos de imóvel não são comprimidas/redimensionadas hoje, implicando maior custo de armazenamento/egress do que o necessário, além do ponto de privacidade já citado em AUD-121-008.

**Recomendação:** Executar a validação visual já desenhada (`04-VALIDACAO-COMPRESSAO.md` da Fase 120) antes de ativar.

**Dependências:** Amostra de fotos reais autorizadas.

**Esforço:** Pequeno — é um procedimento manual já desenhado, não uma implementação nova.

---

## Resumo quantitativo

| Severidade | Quantidade |
|---|---|
| P0 | 0 |
| P1 | 8 (AUD-121-001, 002, 003, 004, 005, 006, 017, 019) |
| P2 | 7 (AUD-121-007, 008, 009, 010, 011, 016, 020) |
| P3 | 5 (AUD-121-012, 013, 014, 015, 018) |
| **Total** | **20** |
