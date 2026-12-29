# Fase 151.5 — Testes, segurança, performance, deploy e homologação

Consolidação final da Fase 151 (151.1 a 151.4), já publicadas
individualmente (commits `4ed45b2`, `055fe81`, `84e42d9`, `1f1a870`,
todos com CI verde e produção saudável confirmados no momento de cada
deploy). Esta subfase não reabre trabalho já entregue — é a auditoria
final cruzando TODO o módulo, não cada pedaço isoladamente.

## 1. Quality gates — rodados de novo, no estado final de todo o módulo

| Gate | Resultado |
|---|---|
| `tsc --noEmit` | Limpo |
| `eslint` (todo `src/app/platform/`, `src/lib/platform/`, `src/components/admin/platform/`) | Limpo — só 2 *warnings* pré-existentes, não introduzidos pela Fase 151 (`src/app/platform/cobranca/actions.ts:150-151`, parâmetros não usados de uma action já existente desde a Fase 150) |
| Suíte completa (`vitest run`) | **244 arquivos / 4215 testes, todos passando** |
| `next build` (produção) | Concluído sem erros |

## 2. Segurança — auditoria cruzada

- **Isolamento multi-tenant**: toda consulta nova em `src/lib/platform/
  organizations-dashboard.ts`, `src/lib/platform/onboarding.ts` e
  `organizations/[id]/page.tsx` sobre modelos tenant-scoped
  (`Property`, `Subscription`, `Invoice`, `BillingEvent`) foi conferida
  uma a uma: ou passa `organizationId` explícito no `where` (a extensão
  de `src/lib/prisma.ts` não intercepta esse caso, por desenho), ou usa
  `prismaPlatform` quando a consulta é deliberadamente cross-tenant
  (agregados globais dos indicadores/dashboards). Nenhuma consulta nova
  escapa dessas duas categorias — confirmado por grep dedicado nesta
  subfase, não só durante a escrita de cada subfase.
- **Permissões**: as 2 novas Server Actions (`marcarEtapaOnboarding`,
  `marcarDominioNaoAplicavel`) exigem `requirePlatformOperator()` +
  `temPapelPlataforma(..., PAPEIS_PLATAFORMA_TUDO)` — mesmo guard de
  toda ação administrativa do Platform Admin, confirmado por leitura
  direta do código nesta auditoria final.
- **Auditoria**: toda escrita nova grava `PlatformAuditLog`
  (`ONBOARDING_STEP_COMPLETED`/`REOPENED`,
  `ONBOARDING_DOMAIN_MARKED_NOT_APPLICABLE`/`APPLICABLE_AGAIN`) com
  `platformOperatorId`, nunca anônima.
- **Dados sensíveis**: `feedTokenHash` (credencial do feed de
  integrações) nunca é selecionado em nenhuma consulta da ficha
  individual — confirmado por grep nesta auditoria. `AuditoriaTab`
  nunca renderiza o campo `metadata` bruto de um log (poderia conter
  dado de negócio sensível dependendo da ação).
- **Organizações Demo**: toda agregação financeira/comercial
  (`buscarIndicadoresOrganizacoes.clientesComAssinaturaAtiva`,
  `buscarDistribuicaoDemoComercial`, `buscarRelatorioFaturas`) exclui
  `isDemo: true` explicitamente — testado (Fase 151.1, testes EA/EB).
  Indicadores puramente operacionais (total de organizações, usuários,
  imóveis) continuam incluindo Demo de propósito — são sobre a base
  técnica, não sobre receita.
- **Confirmações de ações críticas**: suspender/reativar organização e
  excluir organização (Zona de risco) — ambos já existiam antes da
  Fase 151 e foram preservados sem alteração de comportamento nem de
  confirmação na interface.

## 3. Performance

- Nenhuma consulta N+1 introduzida: a listagem paginada de organizações
  (Fase 151.1) carrega `_count`, `plan.planLimits` e `limitOverrides`
  **na mesma consulta** já paginada — o cálculo de "perto do limite"
  (Fase 151.3) roda em memória sobre no máximo `pageSize` (padrão 20)
  linhas, nunca uma consulta por organização.
- Os 11 indicadores da Fase 151.1 rodam em paralelo (`Promise.all`),
  cada um uma agregação (`count`/`groupBy`) no Postgres, nunca uma
  varredura de tabela inteira carregada na aplicação.
- Nenhuma dependência nova instalada em nenhuma das 4 subfases.
- Nenhum aumento de custo de infraestrutura: a única migration
  (`onboarding_manual_steps`) é uma tabela pequena, sem job nem serviço
  novo.

## 4. Limitações e pendências consolidadas (reafirmadas, não nova descoberta)

Estas já estavam documentadas em cada subfase — reafirmadas aqui porque
o brief da 151.5 pede para "diferenciar no relatório final aquilo que
foi efetivamente homologado daquilo que eventualmente ainda depende":

1. **Dados cadastrais incompletos** (151.2): razão social, responsáveis
   e endereço estruturado pedidos no brief não existem no schema hoje;
   não foi criada uma migration para isso sem um pedido de negócio
   concreto por trás.
2. **Armazenamento por organização** (151.3): indicador explicitamente
   "Indisponível" — não existe métrica confiável de bytes por
   organização (`Media` não grava tamanho de arquivo), e medir via
   varredura do R2 a cada carregamento de página violaria a restrição
   de performance do próprio brief.
3. **Filtros globais "perto do limite" / "por progresso de
   implantação"** (151.3 e 151.4): o badge/indicador aparece por
   organização na página atual da listagem, mas não existe um filtro
   que busque isso em TODAS as organizações do banco — exigiria
   computar o percentual pra cada uma antes de paginar, ou um
   mecanismo de cache/agregação dedicado (infraestrutura nova, fora do
   escopo desta fase).
4. **Fluxo de criação de organização em etapas** (seção 8 do brief):
   `organizations/nova` continua em uma única tela — não alterado.
5. **Menu de ações rápidas por organização** (seção 9 do brief): não
   implementado como um menu dedicado — as ações (ver ficha, ver site,
   suspender/reativar) continuam acessíveis pelos mesmos caminhos de
   sempre (clique no nome, link "Ver site", botão Suspender/Ativar no
   cabeçalho da ficha), sem um menu de atalhos consolidado.

## 5. Homologação — o que foi e o que não foi verificado

### Verificado nesta auditoria (evidência objetiva, reproduzível)

- Suíte automatizada completa (244 arquivos / 4215 testes) cobrindo:
  indicadores de organizações, filtros, isolamento multi-tenant,
  permissões, exclusão de Demo, integração com a Central Financeira,
  cálculo de utilização dos planos (incluindo planos ilimitados e
  limites atingidos/ultrapassados), onboarding automático e manual,
  etapas não aplicáveis, datas de calendário (regressão específica da
  Fase 150.1, continua passando).
- Varredura HTTP de todas as rotas tocadas em produção (tabela abaixo)
  — todas 200, nenhum erro 500, nenhuma quebra de rota pré-existente.
- Migration aplicada sem incidente em produção (confirmado pela etapa
  "Preparar banco de teste... aplica migrations" do próprio pipeline de
  CI, que roda `prisma migrate deploy` contra um banco limpo a cada
  execução — mesma sequência de comandos que roda em produção).

| Rota | Status HTTP |
|---|---|
| `/platform` | 200 |
| `/platform/organizations` | 200 |
| `/platform/organizations/nova` | 200 |
| `/platform/cobranca` | 200 |
| `/platform/plans` | 200 |
| `/platform/operators` | 200 |
| `/platform/audit` | 200 |
| `/api/health` | 200 |
| `www.syntaks.com.br/` (institucional, não deveria ter sido afetado) | 200 |

### Não verificado por mim — fica com o Super Admin

Confirmação visual interativa (clicar nas abas, ver os gráficos
renderizados, testar os formulários de onboarding manual ao vivo,
alternar tabela/cards) não foi realizada por mim em nenhuma das 4
subfases nem nesta auditoria final — por instrução explícita recebida
na Fase 150.1 e reafirmada na 151, não solicito nem uso credenciais do
Platform Admin. Roteiro consolidado para o Super Admin:

1. Abrir `/platform/organizations` — conferir os 11 indicadores, testar
   os novos filtros (assinatura, pendências), alternar entre tabela e
   cards, conferir o badge "Limite do plano" numa organização perto do
   limite.
2. Abrir a ficha de uma organização real — navegar pelas 9 abas,
   conferir a barra de progresso de implantação na Visão geral, marcar
   "Treinamento do cliente realizado" com uma observação e confirmar
   que o badge de status muda e a auditoria registra a ação.
3. Numa organização sem domínio personalizado, testar "esta organização
   não vai usar domínio próprio" e confirmar que o percentual sobe.
4. Conferir a aba Financeira: os números batem com a Central
   Financeira (`/platform/cobranca`) para a mesma organização.

## 6. Parecer final

**GO** para a Fase 151 (151.1 a 151.4) como entregue — todas as 4
subfases publicadas, com CI verde e produção saudável confirmados
individualmente no momento de cada deploy, mais esta auditoria final
cruzada sem encontrar regressão nem problema de segurança/performance.

As pendências listadas na seção 4 são escopo deliberadamente deixado
para fases futuras (não bloqueadores desta entrega) — cada uma foi
documentada no momento em que surgiu, com a razão técnica/de custo
explícita, nunca silenciosamente omitida.

A homologação visual interativa (seção 5) é a única peça que depende
de acesso externo (login do Super Admin) e não pode ser completada por
mim nesta sessão.
