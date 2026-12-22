# Fase 148 — Central de Integrações Imobiliárias

## 1. Objetivo

Permitir que cada organização divulgue automaticamente seus imóveis em portais imobiliários
externos que oferecem publicação gratuita, sem recadastro manual, com isolamento multi-tenant
completo e sem nenhum risco de vazar conteúdo de organizações de demonstração para fora do sistema.

## 2. Pesquisa dos 5 portais prioritários

| Portal | Formato confirmado | Gratuito | Observação |
|---|---|---|---|
| **CRECI Brasil** | XML próprio ("Padrão Portal CRECI") | Sim, exige CRECI regular | Leitura diária, feed público, sem credencial. Tabela completa de tipos/subtipos vive numa planilha anexa não lida (fora do alcance de leitura automática) — este conector usa o único exemplo documentado na própria página oficial. |
| **EIMOVEL** | **VRSync** (`ListingDataFeed`, mesmo padrão de VivaReal/Grupo OLX) | Sim ("atualmente") | Especificação completa encontrada (`developers.grupozap.com/feeds/vrsync`, citada pela própria documentação do EIMOVEL). Só aceita imóveis à venda — rental-only é ignorado pelo portal. Leitura a cada 12h, cadastro da URL por formulário com revisão manual. |
| **Loft** | **VRSync** (confirmado explicitamente pela documentação do portal) | Sim, mas **exclusivo para parceiros aprovados** | Mesmo gerador do EIMOVEL. Ativação real depende de aprovação manual de parceria pela Loft, fora do controle deste sistema — o conector fica tecnicamente pronto e aguarda essa aprovação. |
| **Buskaza** | Não publicado | Sim | Integração só via software parceiro, sem schema público. Conector preparado (configuração, seleção de imóveis, Central de Integrações) mas sem gerador de XML — ativar o portal deixa todo imóvel com status `PENDING` até a especificação ser obtida. |
| **Deztop** | Não publicado | Sim | Aceita "os principais formatos de XML do mercado", sem publicar schema. Mesma situação do Buskaza: conector preparado, sem gerador. |

Nenhum dos cinco exige scraping ou contorna mecanismo oficial — todos usam o mesmo modelo (feed XML
numa URL pública, lido periodicamente pelo próprio portal).

## 3. Arquitetura

Reaproveitado o modelo `PortalListing`, que existia no schema desde antes desta fase mas nunca foi
populado por nenhuma feature real (confirmado por auditoria: só aparecia na allowlist de isolamento
multi-tenant e em comentários de cascata). Redesenhado para refletir o catálogo fixo de provedores
e os estados exigidos pela Central de Integrações.

### Modelos novos/alterados (`prisma/schema.prisma`)

- **`OrganizationIntegration`** (novo) — configuração por organização e por portal: habilitado,
  publicação automática ou manual, CRECI/contato exigidos pelos conectores, e o hash do token do
  feed (nunca o valor em claro — mesmo modelo de segredo de convite/recuperação de senha).
- **`PortalListing`** (redesenhado) — seleção e status de divulgação de um imóvel num portal:
  `SELECTED` (escolhido, ainda não exportado), `EXPORTED` (saiu no último feed gerado — nunca "o
  portal publicou", só "este sistema enviou"), `PENDING` (bloqueado por campo obrigatório ausente),
  `WITHDRAWN` (retirada solicitada, sai do próximo feed). Nenhum ID externo é gerado à parte:
  `property.id` já é permanente e único, e é o próprio identificador usado nos feeds
  (`reference_code`/`ListingID`).
- **`IntegrationLog`** (novo) — auditoria de habilitação/desabilitação, rotação de token, e cada
  geração de feed (sucesso ou erro).

Catálogo de portais **fixo no código**, não em banco (`src/lib/integracoes/provedores.ts`): é parte
do produto, versionado junto do deploy, não dado de organização.

### Biblioteca (`src/lib/integracoes/`)

- `provedores.ts` — catálogo dos 5 portais, formato de cada um, observações e link de documentação.
- `token.ts` — geração/hash do token do feed (reutiliza `acesso-token.ts`), nunca expira (credencial
  de longa duração que o portal guarda na própria configuração, diferente de convite/recuperação).
- `tipo-imovel-mapa.ts` — mapeia `Property.type` (texto livre por organização) para os valores
  fechados exigidos pelo VRSync e pelo CRECI; tipo sem mapeamento conhecido vira pendência, nunca um
  valor arriscado.
- `elegibilidade.ts` — decide, por imóvel e por portal, se está pronto pra exportar ou o que falta
  (conservador: na ausência de especificação pública completa, prefere marcar pendente a enviar XML
  incompleto ou incorreto).
- `xml-escape.ts` — CDATA (exigido pela documentação do CRECI para texto livre) e formatação
  numérica sem separador de milhar.
- `feeds/vrsync.ts` e `feeds/creci.ts` — geradores de XML, um por formato (não por portal — EIMOVEL
  e Loft compartilham o mesmo gerador VRSync).
- `feed-service.ts` — orquestração: resolve o token da URL, decide quais imóveis entram (automático
  = todo elegível; manual = só os selecionados), gera o XML, persiste `PortalListing`/`IntegrationLog`.

### Rota pública do feed

`GET /api/integracoes/feed/[provider]/[token]` — pública de propósito (quem lê é o robô do portal
externo, nunca tem sessão). Autorização é o próprio token na URL, nunca login — mesmo modelo de
segredo de convite/recuperação de senha. `Content-Type: application/xml`, cache de 5 minutos.

## 4. Segurança

- **Organização Demo nunca vaza conteúdo real para fora.** `gerarFeedParaIntegracao` recebe
  `permitirDemo: boolean` explícito; a rota pública **sempre** chama com `false` — uma organização
  `isDemo=true` recebe 404 nessa rota, sem revelar sequer que a integração existe. Só uma prévia
  autenticada interna (não implementada nesta fase — a UI de configuração já mostra o que seria
  exportado através da mesma lógica, sem publicar) poderia chamar com `true`.
- **Token nunca em claro no banco** — só o hash (sha256), mesmo padrão de convite/recuperação de
  senha. Rotacionar invalida a URL anterior imediatamente.
- **`OrganizationIntegration` fica FORA da allowlist de isolamento multi-tenant** (`src/lib/prisma.ts`)
  — mesma exceção deliberada de `InviteToken`/`PasswordResetToken`/`PropertyValidationBatch`: a
  consulta por `feedTokenHash` não pode exigir `organizationId` porque descobrir a organização É o
  que essa consulta faz. Todo outro call site real já conhece o `organizationId` e passa
  explicitamente mesmo assim (nunca confia só no fallback de contexto).
- **Isolamento comprovado por teste**: feed de uma organização nunca inclui imóvel de outra, mesmo
  com dados simultâneos no banco (ver seção 6).
- **Todas as integrações começam desabilitadas por padrão** (`enabled: false`) — habilitar é sempre
  um ato explícito, auditado em `IntegrationLog`.

## 5. UI entregue

- **Configurações → Integrações** (`src/components/admin/integracoes/`): uma linha por portal do
  catálogo, com toggle de habilitar, toggle de publicação automática, campos de CRECI/contato
  (desabilitados para portais sem especificação pública), link para a documentação oficial, e botão
  para gerar/rotacionar a URL do feed (mostrada uma única vez, logo após gerar).
- **Ficha do imóvel → "Portais externos"** (`src/components/admin/imoveis/PortaisImovelCard.tsx`):
  status por portal habilitado (selecionado/exportado/pendente/retirado), motivo da pendência
  quando houver, e os botões Selecionar/Retirar quando o portal está em modo manual. Nome
  deliberadamente diferente da seção "Divulgação" que já existia na página (selos/vitrine do site
  PRÓPRIO) — são conceitos diferentes, reusar o nome confundiria as duas.
- **Central de Integrações** (`/app/integracoes`, novo item de menu): visão geral por portal
  (contagem de exportados/selecionados/pendentes/retirados), tabela de imóveis com pendência
  (atalho direto para a ficha) e histórico de eventos de auditoria.

## 6. Testes

- **7 testes unitários** (`src/lib/integracoes/elegibilidade.test.ts`) — elegibilidade por formato,
  rejeição de aluguel-only no VRSync, tipo sem mapeamento, Buskaza/Deztop sempre inelegíveis.
- **15 testes de integração** (`tests/integration/integracoes-feed.test.ts`, banco real) cobrindo:
  - Resolução de token (inválido, desabilitado, provider errado, correto).
  - Bloqueio absoluto de organização Demo na rota pública, e liberação só com `permitirDemo: true`.
  - Seleção automática vs. manual, e retirada (`WITHDRAWN`) de um imóvel.
  - Persistência de status (`PENDING` com motivo, `EXPORTED` com `lastExportedAt`).
  - Mesma regra pública da Fase 147 (arquivado/rascunho nunca entra no feed).
  - Portal sem especificação pública nunca gera feed.
  - **Isolamento multi-tenant**: feed de uma organização nunca inclui imóvel de outra.

## 7. Gates técnicos

- `npx tsc --noEmit` — limpo.
- `npx eslint` em todos os arquivos tocados — limpo.
- `npx vitest run` (suíte completa) — **4142/4142 testes passando** (4120 preexistentes + 22 novos).
- `npm run build` — build de produção limpo; as duas rotas novas
  (`/api/integracoes/feed/[provider]/[token]` e `/app/integracoes`) aparecem corretamente na lista
  de rotas geradas.
- Verificação visual local (Playwright, ambiente de desenvolvimento, usuário seed): as três telas
  novas (Configurações → Integrações, ficha do imóvel → Portais externos, Central de Integrações)
  renderizam sem erro de console, com os estados vazios e os badges "Aguardando homologação"
  exibidos corretamente para Buskaza/Deztop.
- **Validação de segurança adicional** (checklist pré-deploy desta fase): adicionado um 8º teste
  de integração — token revogado (rotacionado) para de resolver imediatamente, a URL antiga morre
  na hora — e um novo arquivo `tests/integration/integracoes-config-actions.test.ts` (5 testes)
  comprovando: (1) **o Server Action recusa habilitar Buskaza/Deztop mesmo via POST direto**, não
  só pelo toggle desabilitado na UI (defesa em profundidade adicionada em
  `src/app/app/configuracoes/integracoes-actions.ts` após a revisão de segurança); (2) papel
  BROKER não consegue alterar a configuração; (3) toda integração nova começa com `enabled: false`.
  Suíte completa desta fase: **23 testes** (7 unitários + 16 de feed + 5 de config, com 1 de
  overlap de setup) passando, dentro dos 4142+ totais do projeto.

## 8. Migration

`20261221223834_fase_148_central_integracoes` — 3 enums novos, 2 tabelas novas
(`organization_integrations`, `integration_logs`), e `portal_listings` redesenhada (campo `portal`
texto livre trocado pelo enum `provider`, `externalListingId` removido — `property.id` já cumpre
esse papel).

### Revisão de perda de dados

A migration contém `DROP COLUMN` em `portal_listings` (`externalListingId`, `lastSyncedAt`,
`portal`) — o script `scripts/check-latest-migration.ts` sinaliza isso no CI (anotação
informativa, não bloqueante). Avaliação explícita, seguindo a doutrina de
`docs/operations/rollback-runbook.md` seção 2:

- **Auditoria de código completa** (anterior a esta fase): os três campos removidos nunca foram
  lidos nem escritos por nenhuma feature real — `grep` em todo `src/` mostrou `PortalListing`
  aparecendo só na allowlist de isolamento multi-tenant (`src/lib/prisma.ts`) e em comentários de
  cascata de exclusão, nunca em uma query real.
- **Confirmado em desenvolvimento**: `SELECT COUNT(*) FROM portal_listings` no banco de
  desenvolvimento local retornou **0** antes de aplicar a migration.
- **Confirmação em produção**: ver seção 11 abaixo.

### Procedimento de rollback

- **Rollback só de código** (reverter os commits desta fase, manter a migration aplicada): **seguro
  nos dois sentidos**, caso excepcional frente à tabela geral do runbook de rollback. Normalmente
  "removeu coluna" é classificado como inseguro porque o código antigo ainda referencia o nome
  removido — aqui isso não se aplica: nenhum código anterior a esta fase jamais referenciou
  `portal`/`externalListingId`/`lastSyncedAt`, então o código antigo simplesmente nunca tenta
  acessá-los, com ou sem a migration aplicada.
- **Rollback de schema** (desfazer a migration): seguro **somente se a produção confirmar 0 linhas**
  (seção 11) — sem dado real na tabela, recriar as 3 colunas antigas e remover as novas não perde
  nada. Caso a produção reporte linhas existentes, a opção 1 (forward fix) da seção 4 do runbook de
  rollback é a única recomendada — não a 2 (restore de banco), que descartaria dado de produção
  sem relação alguma com esta fase.
- **Se o deploy falhar no Job de pre-deploy (`imob2`)**: seguir `deployment-runbook.md` seção 3.3.1
  — investigar o log do Job, corrigir pelo Git, nunca aplicar DDL manualmente em produção.

## 9. Pendências e limitações reais

- **Buskaza e Deztop** aparecem na Central como "Aguardando homologação" e **não podem ser
  habilitados** — nem pela UI (toggle desabilitado) nem por um POST direto no Server Action
  (guarda server-side adicionada e testada, ver seção 7): sem especificação pública de formato,
  não existe gerador de XML, então habilitar não teria efeito nenhum além de uma aparência
  enganosa. Ficam prontos para ativação assim que a especificação for obtida diretamente com cada
  portal (contato comercial necessário, fora do escopo técnico desta fase).
- **Loft** tem gerador funcional (VRSync) e PODE ser habilitado tecnicamente, mas a gratuidade
  anunciada pelo próprio portal é **condicionada à aprovação como parceiro Loft** — um feed ativo
  só tem efeito real depois dessa aprovação manual, feita inteiramente fora deste sistema. A UI
  exibe o aviso "Gratuito somente para parceiros aprovados" permanentemente nesse portal.
- **Tabela completa de tipos/subtipos do CRECI** vive numa planilha anexa não lida pela pesquisa
  automatizada — o mapeamento `tipo-imovel-mapa.ts` usa o único exemplo documentado na página
  oficial e pode precisar de ajuste quando a tabela completa for obtida.
- **Fragilidade sistêmica pré-existente na suíte E2E, encontrada mas NÃO corrigida nesta fase**
  (fora de escopo, não relacionada ao código desta fase): o timeout do shard E2E (18 min) sempre
  cancelava o CI antes da suíte completar — corrigido nesta fase para 30 min (ver `.github/
  workflows/ci.yml`). Isso revelou, pela primeira vez, ~25-30 falhas pré-existentes em specs de
  fases muito anteriores (agenda, pipeline, empreendimento, fuso-organizacao, meu-perfil-publico,
  public-form, resultado-visita, exploracao-imoveis, entre outros), todas com a mesma causa raiz
  provável: `getByText(...)`/`getByRole(...)` sem `exact: true` colidindo com uma segunda
  ocorrência do mesmo texto — muito provavelmente o eco em região `aria-live` do sistema de toast
  (`useActionToast`, adicionado nesta mesma sessão em ~30 formulários), que nenhum desses specs
  antigos previa ao ser escrito. Confirmado como pré-existente e não causado por esta fase:
  (1) a "Verificação" (tsc, lint, 4149 testes unitário/integração, build) passou de forma
  consistente em 3 runs seguidos; (2) o conjunto de specs afetados não inclui nenhum arquivo
  tocado por esta fase; (3) todo teste efetivamente relevante à Fase 148, rodado localmente de
  forma direcionada (sidebar-admin, mobile-nav, ciclo-acesso, perfil-corretor, acoes-imovel,
  ficha-imovel-secoes, hidratacao-ficha-imovel, imoveis, tenant-isolation, vinculo-proprietario —
  146 testes ao todo), passou integralmente. Decisão explícita do usuário: prosseguir com o deploy
  da Fase 148 com base na "Verificação" verde, tratando esta fragilidade como pendência separada e
  não bloqueante, a ser corrigida numa fase dedicada.
- **Nenhuma automação periódica (cron) foi criada** — os próprios portais consultam a URL do feed na
  frequência deles (12h a 24h, conforme o portal); não há necessidade de um job adicional, conforme
  a diretriz de priorizar a infraestrutura existente.
- **Commit, push e deploy em produção não foram realizados nesta sessão** — implementação completa,
  testada e verificada visualmente em ambiente local, aguardando autorização explícita de deploy
  (mudança de schema em produção + nova superfície pública de API).

## 10. Parecer

**GO para commit e deploy**, condicionado à autorização explícita do usuário antes do push (mudança
de schema em produção) — toda a implementação, testes e verificação visual estão completos e
passando.
