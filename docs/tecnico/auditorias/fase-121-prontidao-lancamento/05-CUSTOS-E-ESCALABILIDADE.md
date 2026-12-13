# 05 — Custos e escalabilidade

## Limitação declarada de proveniência

Esta auditoria não teve acesso a tarifas atuais de provedores (DigitalOcean, Neon, Cloudflare R2, Resend) via API ou cotação real. Nenhum preço de provedor foi inventado. O que segue é baseado em configuração/comportamento real do código (o que determina o volume de recursos consumidos), não em custos confirmados.

## Armazenamento e processamento de imagens

- Toda imagem de imóvel é redimensionada a no máximo 2048px de largura e reencodada em WebP qualidade 82 **quando a compressão estiver ativa** (`src/lib/property-image-limits.ts`) — hoje desativada por padrão (ver `06-IMAGENS-R2.md`). Enquanto desativada, fotos são armazenadas no tamanho/formato original do upload (até 10MB por imagem, limite de validação), o que é um multiplicador de custo real de armazenamento e egress até a flag ser ativada.
- Limite atual de fotos por imóvel no código: 10 (BASICO) / 20 (PRO) / 40 (PREMIUM). Proposta em estudo: 15/20/40.
- Limite atual de imóveis por organização no código: 50/250/1000. Proposta em estudo: 150/500/1500.
- **Não existe hoje nenhum `PlanLimit` agregado de armazenamento total por organização** — os limites existentes (PROPERTIES, PHOTOS_PER_PROPERTY) limitam contagem, não bytes. Pior caso teórico por organização PREMIUM, com a proposta aplicada: 1500 × 40 = 60.000 arquivos de imagem (vs. 40.000 no limite atual).

## Fórmula paramétrica para estimar custo de imagens (valores de provedor a confirmar)

```
custo_armazenamento_mensal(org) = tamanho_medio_por_foto_MB × fotos_por_imovel × imoveis_ativos × preco_R2_por_GB_mes
custo_egress_mensal(org) = visualizacoes_estimadas × tamanho_medio_servido_por_foto_MB × preco_R2_egress_por_GB
```

Valores que precisam ser confirmados antes de qualquer conclusão de sustentabilidade:
- `tamanho_medio_por_foto_MB` após compressão real (não medido nesta auditoria — depende da validação visual pendente da Fase 120-B).
- `preco_R2_por_GB_mes` e `preco_R2_egress_por_GB` atuais no plano real contratado.
- `visualizacoes_estimadas` por imóvel/mês (não há dado de produto real ainda, pré-lançamento).

## Banco de dados (Neon)

Informado visualmente pelo proprietário (não verificado por API nesta auditoria): projeto `imob`, plano Free, PostgreSQL 16, branch `production`, região AWS US East 2, histórico de retenção de 6 horas. **Esta informação não foi confirmada tecnicamente por este relatório** — qualquer decisão de sustentabilidade de custo que dependa do plano Neon real deve ser validada diretamente no painel antes do lançamento comercial.

## Processamento/compute (DigitalOcean)

Não há `app.yaml`/Dockerfile versionado no repositório — a configuração do App Platform (tamanho de instância, escala) vive só no painel da DigitalOcean, não auditável por código nesta fase (AUD-121-018).

## Custos sem dado confiável disponível — declarados como ausência, não inventados

- Custo real de Resend (envio de e-mail) por volume de convites/notificações.
- Custo real de Upstash Redis (rate limiting) por volume de requisições.
- Custo de Sentry por volume de eventos.
- Custo real de egress do R2 sob tráfego de produção real (pré-lançamento, sem dado histórico).

## Avaliação dos preços-alvo propostos (R$99/199/349)

**Não é possível declarar os preços como sustentáveis ou insustentáveis com dados reais de custo** — isso exigiria os valores de tarifa de provedor e volume real de uso que não estão disponíveis nesta auditoria. O que pode ser dito com confiança a partir do código:

1. A proposta reduz os preços de PRO (R$249→R$199) e PREMIUM (R$499→R$349) em relação ao que está configurado hoje — isso por si reduz a margem disponível para absorver qualquer custo de imagem/armazenamento, independentemente de qual seja o custo real.
2. A proposta aumenta os limites de imóveis/fotos em todos os planos — mais uso permitido por organização, sem um teto de armazenamento agregado implementado.
3. A combinação (preço menor + limite maior) é a direção que mais pressiona a margem — recomenda-se obter cotação real de R2 (armazenamento + egress) antes de aplicar a proposta, não presumir que os limites atuais eram calibrados com margem suficiente.

**Nenhuma margem de lucro é apresentada como comprovada** — não há dados reais de custo nesta auditoria para sustentar essa afirmação em qualquer direção.
