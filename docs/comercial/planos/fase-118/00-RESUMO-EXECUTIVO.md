# 00 — Resumo executivo — Fase 118

**Veredito: AGUARDANDO APROVAÇÃO COMERCIAL.** Auditoria exclusivamente documental — nenhum código, schema, dado, plano, preço ou módulo foi alterado; nenhuma migration, commit, push ou deploy foi executado; a Imobiliária Demo não foi criada.

## 1. Resumo

Esta fase investigou a viabilidade de custo dos preços-alvo já decididos na Fase 117 (BASICO R$99, PRO R$199, PREMIUM R$349) e propôs alternativas de limites comerciais, com base em preços oficiais de fornecedor (Cloudflare R2, Neon, DigitalOcean, Resend, Upstash, Sentry — todos consultados em 2026-10-12, com URL e fonte citadas) e em auditoria de código do pipeline real de armazenamento de fotos.

## 2. Principais custos encontrados

- **Armazenamento de fotos (R2)**: irrelevante na escala discutida — menos de US$2,20/mês mesmo no cenário de "alto consumo" com 1.000 imóveis e 30 fotos cada. Fotos de imóvel **não passam por nenhuma compressão** hoje (confirmado no código) — tamanho real depende inteiramente do que o navegador do usuário envia, até o limite técnico de 10MB/foto.
- **Achado de risco não solicitado explicitamente, mas relevante**: existe um caminho real e hoje não mitigado para acúmulo de arquivos órfãos no R2 — em especial, **excluir uma organização nunca limpa seus arquivos no R2**, e depois da exclusão nem a ferramenta manual de limpeza existente consegue mais alcançá-los. Isso não é um custo alto hoje (poucas organizações), mas é uma dívida que cresce silenciosamente.
- **Custos verdadeiramente compartilhados e hoje majoritariamente gratuitos/fixos**: Neon (Free, teto de 20GB para toda a conta — não por organização), DigitalOcean (tier real em produção NÃO VERIFICADO), Resend (Free, 3.000 e-mails/mês, limite diário de 100), Upstash (Free, permanente), Sentry (Free ou Team, NÃO VERIFICADO qual).
- **Nenhum custo de IA, gateway de pagamento ou integração paga existe hoje** para ser medido — qualquer um desses, se implementado no futuro, exigiria um novo estudo de custo próprio.

## 3. Viabilidade preliminar dos preços R$99/199/349

**Viáveis sob a ótica de custo de infraestrutura.** Margem de contribuição direta estimada acima de 99% nos três planos — o custo variável mensurável (armazenamento) é muito baixo frente aos preços-alvo. O risco real de margem está no **rateio do custo fixo compartilhado numa base pequena de clientes pagantes** (sensibilidade maior no BASICO, em termos percentuais) e em **tetos compartilhados** (Neon 20GB, Resend 100 e-mails/dia) que podem gerar interrupção operacional antes de gerar custo financeiro. Ver cenários completos em `03-SIMULACAO-MARGENS.md`.

## 4. Alternativas de limites por plano

Três alternativas apresentadas em `04-CENARIOS-LIMITES.md`: Conservadora (manter como está, só subir usuários do BASICO para 2), Equilibrada (imóveis 150/500/1.500, usuários 3/8/20, fotos 15/20/40) e Competitiva (igualar ao teto do benchmark: 300/800/2.000 imóveis, 3/10/20 usuários). **Recomendação desta auditoria: Alternativa Equilibrada** — competitiva sem acelerar o risco sobre o teto compartilhado da Neon. Detalhamento e justificativa em `06-RECOMENDACAO-COMERCIAL.md`.

## 5. Riscos e dependências

Valores de catálogo auditados vêm de seed/script, não confirmados contra produção real; nenhum custo foi medido (todos calculados sobre cenários com premissas explícitas); lacuna de `PlanModule` permanece registrada como fase técnica independente, não bloqueante para revisar limites de planos já existentes; mudança de catálogo não afeta organizações com override já negociado; margem real só será confirmada com clientes pagantes reais. Lista completa em `05-RISCOS-E-DEPENDENCIAS.md`.

## 6. Documentos criados

Todos em `docs/comercial/planos/fase-118/`, nenhum documento da Fase 117 foi modificado:
- `00-RESUMO-EXECUTIVO.md` (este documento)
- `01-AUDITORIA-ARMAZENAMENTO-R2.md`
- `02-CUSTOS-INFRAESTRUTURA.md`
- `03-SIMULACAO-MARGENS.md`
- `04-CENARIOS-LIMITES.md`
- `05-RISCOS-E-DEPENDENCIAS.md`
- `06-RECOMENDACAO-COMERCIAL.md`
- `07-DECISOES-PENDENTES.md`

## 7. Estado final do repositório

Drift pré-existente preservado integralmente: `src/app/layout.tsx` (modificado, não tocado nesta fase) e `public/demo-fotos/` (não rastreado, não tocado). Os 10 documentos da Fase 117 (`docs/comercial/planos/*.md`, fora da subpasta `fase-118/`) permanecem como estavam, também não comitados (aguardando aprovação desde a fase anterior). Os 8 documentos novos desta fase (`docs/comercial/planos/fase-118/*.md`) foram criados e também **não foram comitados**.

## 8. Confirmação

Nenhuma implementação, alteração de dado, commit ou push foi realizado nesta fase. Nenhum código-fonte, schema, configuração, variável de ambiente, credencial, plano, preço, limite, módulo ou organização foi modificado. A Imobiliária Demo não foi criada. Nenhuma integração externa com efeito real (Resend, IA, gateway de pagamento) foi acionada.

**Aguardando aprovação comercial do proprietário antes de qualquer implementação. Não iniciar a próxima fase automaticamente.**
