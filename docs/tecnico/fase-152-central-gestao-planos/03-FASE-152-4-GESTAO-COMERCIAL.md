# Fase 152.4 — Gestão comercial e controle de alterações

## O que já existia (confirmado na Fase 152.3, reaproveitado aqui)

A separação entre preço de catálogo e preço contratado **já existe**
desde a Fase P.9: `Organization.priceMonthlyCentsOverride` e
`OrganizationLimitOverride` sempre vencem o catálogo quando presentes
(`precoEfetivoCents`/`limiteEfetivoDoCatalogo`, `entitlements.ts`). Esta
subfase não recria esse mecanismo — constrói a **interface de análise e
aplicação seletiva** em cima dele, exatamente como o brief pede
("reaproveitando mecanismos existentes sempre que possível").

## O que foi implementado

### Análise de impacto (nova aba "Preços e condições", sem escrever nada)

`analisarImpacto` (Server Action, `impacto-actions.ts`) calcula, a
partir de um preço proposto:

- Quantas organizações com assinatura ativa ficariam afetadas
  (sem override) vs. protegidas (com override).
- MRR atual vs. MRR projetado e a diferença — **sempre rotulado como
  projeção**, nunca como receita recebida.
- Lista nominal das organizações com condição comercial diferenciada.
- Opcionalmente, pra limites de `PROPERTIES`/`USERS`: quais
  organizações (sem override próprio pra aquela feature) ficariam
  acima do novo limite proposto.

Nada é persistido nesta etapa — é 100% leitura, igual a toda outra
camada "-dashboard"/"-detalhe" das Fases 150-152.

### 3 modalidades de aplicação de preço

1. **Direto no catálogo (já existia)**: `atualizarPlano` (`/editar`,
   inalterado) — afeta todo mundo sem override imediatamente. Continua
   sendo o caminho mais simples quando esse é o efeito desejado.
2. **"Manter preços anteriores para assinaturas existentes"**
   (`congelarPrecoEAtualizarCatalogo`, novo): antes de atualizar
   `Plan.priceMonthlyCents`, grava `priceMonthlyCentsOverride` = preço
   atual em TODA organização do plano que ainda não tinha override
   próprio — nunca sobrescreve quem já tinha (testado explicitamente,
   JE). Resultado: só novas contratações (que nascem sem override)
   pagam o preço novo.
3. **"Aplicar a organizações selecionadas"**
   (`aplicarPrecoAOrganizacoesSelecionadas`, novo): grava o override
   só nas organizações marcadas na lista, sem tocar
   `Plan.priceMonthlyCents`. Valida que cada organização pertence ao
   plano informado antes de gravar (testado, JG) — nunca aplica o
   preço de um plano a uma organização de outro.

### Alteração de limites (análise, aplicação continua em /editar)

A análise de impacto (seção acima) cobre `PROPERTIES`/`USERS` — as duas
features com contagem direta e barata (`_count` na mesma consulta,
sem segunda query por organização). `CRM_CLIENTS` exigiria contar
`Person` por organização, uma consulta tenant-scoped a mais por
feature — deixado de fora desta análise por custo, documentado como
limitação, não implementado silenciosamente de outro jeito. A aplicação
em si continua via `/editar` (inalterada) — a análise serve pra decidir
ANTES de ir lá reduzir o limite.

### Alterações de módulos

**Não implementado nesta subfase.** Diagnóstico confirmou que não existe
HOJE nenhuma interface no Platform Admin para editar a associação
módulo↔plano (`EditarPlanoForm` não tem nenhum campo de módulo) —
módulos são configurados só por script/seed. "Antes de remover
funcionalidades, identifique organizações afetadas" pressupõe que
remover já é possível; construir essa capacidade do zero (UI de
associação + a análise de impacto dela) é um escopo maior que esta
subfase, documentado como pendência explícita.

### Versionamento

Avaliado e descartado por falta de necessidade comprovada: criar uma
tabela de "versão de plano" exigiria também um mecanismo de vigência
futura (agendamento), que o próprio brief pede para evitar sem
necessidade técnica comprovada ("não crie scheduled jobs adicionais sem
necessidade... avaliar reaproveitamento da infraestrutura existente").
O histórico de alterações de preço já é suficiente usando
`PlatformAuditLog` (reaproveitado, Fase 152.3) — não há hoje um pedido
de negócio por aplicação agendada numa data futura automática; a opção
"a partir de uma data futura mediante operação administrativa
explícita" do brief é satisfeita pelas 2 modalidades acima, que sempre
exigem um clique deliberado do operador, nunca uma execução automática.

## Segurança

- Todas as novas Server Actions exigem `requirePlatformOperator()` +
  `temPapelPlataforma(..., PAPEIS_PLATAFORMA_TUDO)`.
- Toda aplicação grava `PlatformAuditLog`
  (`PLAN_PRICE_UPDATED_WITH_GRANDFATHERING`,
  `ORGANIZATION_PRICE_OVERRIDE_APPLIED_BULK`).
- `aplicarPrecoAOrganizacoesSelecionadas` valida `organizationId`
  pertence ao `planId` informado antes de qualquer escrita — confirmado
  por teste (JG).
- Nenhuma fatura emitida/paga é tocada — estas actions só mexem em
  `Organization`/`Plan`, nunca em `Invoice`.

## Testes executados

- `tsc --noEmit`: limpo.
- `eslint`: limpo.
- `tests/integration/platform-impacto-comercial.test.ts` (novo, 7
  testes):
  - JA) projeção correta: sem override recebe o preço novo, com
    override permanece intocado, MRR atual/projetado batem.
  - JB/JC) análise de limite ignora organizações com override próprio
    pra aquela feature.
  - JD/JE) congelar preserva preço antigo via override, nunca
    sobrescreve quem já tinha override.
  - JF) aplicar a selecionadas grava só nas escolhidas, catálogo
    intocado.
  - JG) organização de outro plano nunca é afetada, mesmo se o id for
    passado por engano/má-fé.
- Suíte completa: **4236/4236 testes passando** (7 novos).
- `next build`: concluído sem erros.

## Limitações e pendências

- **Análise de limite**: só `PROPERTIES`/`USERS` (custo-benefício,
  documentado acima). `CRM_CLIENTS` fica pendente se houver demanda.
- **Edição de módulos por plano**: não existe hoje nenhuma interface —
  construir isso (UI + análise de impacto de remoção) é pendência
  explícita, fora do escopo desta subfase.
- **Vigência futura agendada**: avaliada e descartada por falta de
  necessidade comprovada e pela restrição do próprio brief contra
  scheduled jobs novos sem justificativa forte.
- Nenhuma alteração comercial real foi executada durante esta
  implementação ou os testes — toda escrita dos testes automatizados
  usa organizações de teste isoladas, destruídas ao final.
- Confirmação visual interativa: não realizada por mim — mesma razão
  de sempre.
