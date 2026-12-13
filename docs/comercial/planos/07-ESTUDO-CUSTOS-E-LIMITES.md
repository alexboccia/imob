# 07 — Estudo de custos e capacidade

**Nenhum custo de infraestrutura real foi inventado aqui.** Onde não há dado medido, este documento apresenta a fórmula e as premissas necessárias para calcular, não um número fechado.

## Componentes de custo por organização

### 1. Armazenamento de imagens (Cloudflare R2)
- Mecanismo: `src/lib/r2.ts`, limite de tamanho por arquivo em `src/lib/upload-validation.ts:13` (`LIMITE_TAMANHO_BYTES`).
- **Fórmula de capacidade**: `armazenamento_total_org = Σ(imóveis_ativos × fotos_por_imóvel × tamanho_médio_por_foto)`.
- Premissas necessárias para um número real: (a) tamanho médio real de foto após qualquer compressão aplicada no upload — **NÃO VERIFICADO nesta auditoria, exigiria inspecionar o pipeline de upload em produção ou medir uma amostra real**; (b) preço vigente de armazenamento R2 por GB/mês (tarifa pública da Cloudflare, consultável, não investigada nesta fase por ser dado comercial de terceiro, não técnico do produto).
- Implicação direta para o plano: **subir o limite de imóveis (proposta em `06-PROPOSTA-BASICO-PRO-PREMIUM.md`) multiplica diretamente esse custo** — antes de aprovar 300+ imóveis no BASICO, vale calcular esse número com uma amostra real de tamanho de foto.

### 2. Banco de dados (Neon PostgreSQL)
- Custo por linha adicional (Property, Person, PropertyInterest etc.) é **irrelevante em volume absoluto** nas escalas discutidas aqui (centenas a poucos milhares de linhas por organização) — não é o fator limitante de custo. O fator relevante é o **tamanho total do banco compartilhado** (plano Neon Free tem limite de armazenamento total, não por organização) — subir limites de todas as organizações ao mesmo tempo pode, em algum ponto, forçar upgrade do plano Neon. **Decisão de não fazer upgrade da Neon está em vigor desde fases anteriores** — qualquer novo limite de catálogo deve ser avaliado também sob essa restrição, não só sob a ótica comercial.

### 3. Processamento (geração de criativos de marketing)
- Mecanismo: `sharp` (composição de imagem server-side), síncrono, dentro da mesma rota/Server Action.
- **Hoje sem limite de plano** (confirmado em `02-INVENTARIO-FUNCIONALIDADES.md`) — custo de CPU por geração não é controlado por quantidade, só pelo uso espontâneo de cada usuário.
- Risco concreto: se um cliente com plano PREMIUM gerar centenas de criativos/dia, isso consome CPU do mesmo processo que serve todas as organizações (não há fila/worker dedicado identificado nesta auditoria) — **recomenda-se considerar um limite mesmo que generoso**, antes de ter muitos clientes simultâneos, não depois.

### 4. Tráfego (CDN/bandwidth)
- Depende do volume de visitas ao site público de cada imobiliária — não controlado por `PlanLimit` hoje, e não é prática de mercado controlar isso por plano comercial de CRM (tráfego de site público normalmente não é limitado por "quantos imóveis o cliente cadastrou").
- Não investigado em profundidade nesta fase — não é um item do checklist original do briefing além da menção genérica.

### 5. Suporte e manutenção (custo operacional, não de infraestrutura)
- Hoje um único canal de suporte para toda a base (Fase 112) — custo de atendimento cresce linearmente com número de clientes, não com plano. Oferecer "suporte prioritário" como diferencial de plano (como ImobiBrasil faz) exigiria SLA diferenciado, hoje inexistente — ver `08-ROADMAP-DIFERENCIAIS.md`.

## Limite por imóveis ativos vs. total cadastrado

Confirmado: o limite `PROPERTIES` conta apenas imóveis em status "ativo" (`DRAFT`, `AVAILABLE`, `RESERVED` — `src/lib/entitlements.ts:20`). Imóveis `SOLD`, `RENTED` ou `INACTIVE` **não contam contra o limite**. Isso significa:
- Uma imobiliária pode acumular histórico ilimitado de imóveis vendidos/alugados/inativos sem nunca estourar o limite do plano — comercialmente positivo (histórico nunca é "cobrado").
- O limite é, na prática, "quantos imóveis em oferta simultaneamente", não "quantos imóveis a imobiliária já cadastrou na vida" — útil para comunicar corretamente aos clientes, evitando a expectativa errada de que teriam que "apagar" histórico para liberar espaço.

## Pacotes adicionais de imóveis — AUSENTE

Não existe hoje nenhum mecanismo de "comprar mais 100 imóveis" sem trocar de plano inteiro — o único jeito de dar mais capacidade a uma organização específica é o override manual (`OrganizationLimitOverride`, via Super Admin). Não há um fluxo de autoatendimento comercial para isso. Registrado como proposta futura em `08-ROADMAP-DIFERENCIAIS.md`, não implementado.

## Upgrade e downgrade de plano

- Troca de plano (`alterarPlano`, confirmado em fases anteriores) é imediata e não afeta dados já existentes.
- **Reduzir um limite nunca deleta retroativamente dado existente** — confirmado como doutrina já documentada no produto (enforcement só bloqueia a criação de UM NOVO registro acima do limite, nunca remove o que já existe). Isso significa: uma organização pode ficar "acima do limite" depois de um downgrade (ex.: tinha 300 imóveis ativos, foi para um plano de 50) e continuar operando normalmente com os 300, só não consegue cadastrar o 301º até voltar a ficar dentro do limite.
- **Proteção de dados em downgrade**: confirmada pela ausência de qualquer `deleteMany` acionado por mudança de plano (não encontrado em nenhum dos arquivos de `actions.ts` relacionados a plano/organização nesta auditoria nem nas anteriores).

## Comportamento ao atingir o limite

Confirmado em `01-AUDITORIA-PLANOS-ATUAIS.md` §3: a Server Action de criação simplesmente rejeita a nova criação com mensagem de erro — não há fila de espera, não há downgrade automático, não há cobrança automática de excedente. Isso é compatível com um modelo comercial simples (upgrade manual quando o cliente precisa de mais capacidade), mas não oferece hoje nenhuma automação de upsell no momento exato em que o cliente bate no limite (oportunidade comercial registrada em `08-ROADMAP-DIFERENCIAIS.md`, não implementada).
