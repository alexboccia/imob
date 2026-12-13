# 10 — Custos e sustentabilidade

## Reaproveitamento de evidência

Base: `docs/tecnico/auditorias/fase-121-prontidao-lancamento/05-CUSTOS-E-ESCALABILIDADE.md` (estudo original) e `docs/tecnico/fase-124-comercializacao/08-ESTUDO-CUSTOS.md` (cenários baixo/médio/alto). Nenhum dado novo de tarifa foi obtido nesta fase — mesma restrição de todas as fases anteriores (não usar credenciais expostas para consultar serviços, não contratar serviços).

## Distinção mantida

| Categoria | Itens |
|---|---|
| **Comprovado** (do código) | Configuração de compressão (2048px, WebP 82, hoje desativada); limites reais vigentes; ausência de limite agregado de armazenamento por organização |
| **Estimativa** | Cenários de uso baixo/médio/alto (30/150/800 imóveis ativos por organização, por exemplo) |
| **Hipótese** | Custo de Neon/DigitalOcean por organização (infraestrutura compartilhada entre todas as organizações, proporção nunca medida) |
| **Informação faltante** | Tarifa real de Cloudflare R2 (armazenamento + egress), Resend (por e-mail), tamanho médio de foto pós-compressão (depende da validação visual humana) |

## Recomendação de preços, com ressalvas

**Não é possível recomendar um valor final com confiança** — a mesma conclusão de todas as fases anteriores, inalterada. O que pode ser dito com base no código, não em suposição:

1. A proposta de preço (R$99/199/349) é **menor** que o valor real hoje configurado (R$99/249/499) nos planos PRO e PREMIUM.
2. A proposta de limite é **maior** em todos os planos.
3. A combinação das duas pressiona margem na direção mais arriscada, **independente** de qual seja a tarifa real — mas só uma tarifa real permite dizer se o resultado final é sustentável ou não.

## O que falta para fechar a conta

1. Tarifa real de Cloudflare R2 (armazenamento por GB/mês + egress por GB).
2. Tarifa real de Resend por e-mail enviado.
3. Tamanho médio de foto pós-compressão com fotos reais (validação visual humana, ainda pendente).
4. Estimativa de uso real (visualizações, uploads por organização) — hoje é só uma ordem de grandeza projetada, sem dado de produção real (pré-lançamento).

## Nenhum preço de fornecedor foi inventado

Confirmado, nesta e em todas as fases anteriores.
