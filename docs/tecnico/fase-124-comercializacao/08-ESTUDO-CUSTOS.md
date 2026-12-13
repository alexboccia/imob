# 08 — Estudo de custos e sustentabilidade

## Base utilizada

Reaproveita integralmente o levantamento da Fase 121 (`docs/tecnico/auditorias/fase-121-prontidao-lancamento/05-CUSTOS-E-ESCALABILIDADE.md`), que já declarou a ausência de dados reais de tarifa de provedor e não inventou nenhum preço. Esta fase estende esse estudo com cenários de utilização (baixa/média/alta), conforme pedido, sem adicionar nenhum dado de preço novo que não estivesse já disponível no repositório.

**Nenhuma credencial exposta foi usada para consultar serviços. Nenhum serviço foi contratado. Nenhuma infraestrutura foi alterada.**

## O que é conhecido com confiança (do código, não de tarifa de provedor)

- Toda imagem de imóvel é limitada a 2048px de largura, WebP qualidade 82, **quando a compressão estiver ativa** (`PROPERTY_IMAGE_COMPRESSION_ENABLED`, hoje desativada — ver `docs/tecnico/fase-123-consolidacao/08-COMPRESSAO.md`).
- Limites reais vigentes no catálogo (`src/lib/plan-catalog.ts`): BASICO 50 imóveis/10 fotos, PRO 250/20, PREMIUM 1000/40.
- Limites propostos em estudo (não ativados): BASICO 150/15, PRO 500/20, PREMIUM 1500/40.
- Nenhum `PlanLimit` de armazenamento agregado existe hoje — os limites são por contagem (imóveis, fotos por imóvel), nunca por byte total.

## Modelo de custo parametrizado (fórmulas, não valores finais)

```
armazenamento_mensal(org) = fotos_por_imovel × imoveis_ativos × tamanho_medio_pos_compressao_MB × preco_R2_por_GB_mes
egress_mensal(org) = visualizacoes_mensais × tamanho_medio_servido_MB × preco_R2_egress_por_GB
banco_mensal(org) = parcela_proporcional_do_plano_Neon (não é por organização — é um custo compartilhado da plataforma inteira)
compute_mensal(org) = parcela_proporcional_do_plano_DigitalOcean (idem — custo compartilhado)
email_mensal(org) = convites_e_notificacoes_mensais × preco_Resend_por_email
```

## Cenários de utilização — parametrizados, sem preço de provedor inventado

| Cenário | Imóveis ativos | Fotos/imóvel | Total de fotos | Visualizações/mês (estimativa de uso, não medida) |
|---|---:|---:|---:|---:|
| Baixa (BASICO típico) | 30 | 10 | 300 | 500 |
| Média (PRO típico) | 150 | 20 | 3.000 | 5.000 |
| Alta (PREMIUM típico) | 800 | 40 | 32.000 | 30.000 |

Com a proposta em estudo (150/500/1500 imóveis), o cenário "alta" passaria de 32.000 para até 60.000 fotos (1500 × 40) — **dobro do pior caso atual**, sem nenhum teto de armazenamento agregado para conter isso (mesmo achado já registrado na Fase 121).

## O que permanece pendente de validação (declarado, não inventado)

- `tamanho_medio_pos_compressao_MB`: não medido com fotos reais (depende da validação visual humana da Fase 120-B, ainda pendente).
- `preco_R2_por_GB_mes`/`preco_R2_egress_por_GB`: não verificados contra a conta real do Cloudflare nesta sessão.
- `preco_Resend_por_email`: não verificado contra a conta real.
- Parcela proporcional de Neon/DigitalOcean por organização: depende de quantas organizações dividem o mesmo plano de infraestrutura compartilhada — não medido.
- Visualizações/mês por cenário: estimativa de produto (ordem de grandeza), não dado de uso real medido (pré-lançamento).

## Avaliação dos preços-alvo propostos (R$99/199/349)

**Não é possível declarar os preços como sustentáveis ou insustentáveis** — a mesma conclusão da Fase 121, inalterada, porque nenhum dado de tarifa real foi obtido nesta fase (nem deveria ser, dado a restrição de não contratar/acessar serviços com a credencial exposta). O único fato novo desta fase: a proposta de limites dobra o pior caso de armazenamento por organização PREMIUM, o que **aumenta o risco de margem negativa relativa à redução de preço proposta (R$499→R$349)**, mas isso é uma observação estrutural, não uma conclusão financeira — falta o preço real de R2 para fechar a conta.

## Recomendação

Antes de aprovar os preços/limites propostos, obter cotação real de Cloudflare R2 (armazenamento + egress) e Resend, e medir o tamanho médio pós-compressão com fotos reais (mesma validação já pendente da Fase 120-B) — os dois já estavam pendentes antes desta fase, e continuam sendo os dois dados que fecham o estudo de custo.
