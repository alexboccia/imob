# 18 — Bloqueios de lançamento

## Bloqueios técnicos

**Nenhum.** tsc, lint, build, suíte completa de testes, migrations (3 cenários) e backup/restore todos validados nesta fase.

## Bloqueios operacionais

1. **Rotação da credencial Neon exposta** — pré-requisito para qualquer backup real, qualquer migration real, qualquer acesso administrativo real a produção.
2. **Confirmação de que Upstash está configurado em produção** — sem isso, rate limiting fica desligado (fail-open).
3. **Publicação de 120-D/E** — depende dos dois itens anteriores (backup real validado antes de aplicar a migration correspondente).
4. **Validação visual humana da compressão de imagens** — pré-requisito para ativar `PROPERTY_IMAGE_COMPRESSION_ENABLED`, nunca contornado em nenhuma fase.

## Bloqueios comerciais

1. Preços/limites finais dos planos — decisão do proprietário.
2. Gating dos 5 módulos funcionais sem diferenciação (leads/agenda/financeiro/relatorios/whatsapp) — decisão de produto, não bloqueante por si só.
3. Destino dos 4 módulos decorativos — não bloqueante (inofensivos como estão).
4. Provedor e regras de billing — bloqueia só autoatendimento pago, não o modelo de vendas assistidas atual.
5. Regra completa de cálculo de comissão — não bloqueante (a infraestrutura configurável já atende a diretriz).
6. Comportamento do limite de usuários na aceitação de convite — decisão de produto pendente, não bloqueante para o lançamento inicial (impacto limitado a organizações que convidam mais pessoas do que o limite permite ter ativas).

## Dependências de autorização (nenhuma executada nesta fase)

- Rotação de credenciais reais.
- Backup real contra produção.
- Qualquer migration em produção.
- Qualquer deploy.
- Qualquer alteração de preço/plano real.
- Contratação de provedor de pagamento.

## Síntese

**O sistema está tecnicamente preparado para uma publicação controlada.** Os bloqueios reais são exclusivamente operacionais (credencial exposta, confirmação de Upstash) e comerciais (decisões de preço/billing que não impedem o modelo de negócio atual). Nenhum bloqueio técnico remanescente foi encontrado.
