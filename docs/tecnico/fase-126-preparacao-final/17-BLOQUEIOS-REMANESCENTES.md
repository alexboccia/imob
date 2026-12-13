# 17 — Bloqueios remanescentes

## Técnicos

**Nenhum.** Todos os P0/P1 técnicos foram resolvidos (ver `01-INVENTARIO-PENDENCIAS.md`).

## Operacionais

1. **Rotação da credencial Neon exposta** (P0) — decisão do proprietário, adiada.
2. **Confirmação de Upstash em produção** (P2) — verificação de painel, não código.
3. **Publicação de 120-D/E** (P1) — depende dos dois itens acima + backup real validado.
4. **Validação visual humana da compressão** (P2) — depende de amostra de fotos reais autorizadas.
5. **Monitoramento externo de `/api/health`** (P3) — configuração de infraestrutura.

## Comerciais

1. Preços/limites finais dos planos.
2. Gating adicional dos 5 módulos funcionais sem diferenciação (opcional).
3. Destino dos 4 módulos decorativos (opcional, inofensivo como está).
4. Provedor e regras de billing.
5. Regra completa de cálculo de comissão (a infraestrutura atual já atende a diretriz sem isso).

## Dependências de autorização (nenhuma executada nesta fase)

Rotação de credenciais reais, backup real contra produção, qualquer migration em produção, qualquer deploy, criação real da Imobiliária Demo, qualquer alteração de preço/plano real, contratação de provedor de pagamento.

## Nenhuma pendência foi reclassificada para fechar a fase

Confirmado — AUD-121-016 (credencial) permanece P0, AUD-121-019 (publicação 120-D/E) permanece P1, exatamente como nas fases anteriores.
