# 15 — Roadmap de correções

Organizado por dependência, não apenas por prioridade. Nenhum item deste roadmap foi implementado nesta fase.

## Bloco A — Bloqueantes de lançamento

1. **AUD-121-016** — Rotacionar credencial Neon exposta (duas vezes em chat). Pré-requisito de tudo mais neste bloco.
2. **AUD-121-019** — Backup real de produção + restauração validada (depende de 1). Pré-requisito para publicar 120-D/E.
3. **AUD-121-019** — Publicar Fase 120-D/E (migration + código) em produção (depende de 2).
4. **AUD-121-020 / AUD-121-008** — Validação visual humana da compressão de imagens, depois ativar `PROPERTY_IMAGE_COMPRESSION_ENABLED` (independente do Bloco A.1-3, pode correr em paralelo).
5. **AUD-121-001** — Adicionar os 6 modelos de tenant à guarda automática (`TENANT_SCOPED_MODELS`) — pequeno esforço, reduz risco de manutenção contínua em dados sensíveis (comissões/pagamentos).
6. **AUD-121-004** — Criar teste de integração dedicado para `deletarOrganization` antes de confiar nessa operação com clientes reais.
7. **AUD-121-007** — Confirmar Upstash configurado em produção (rate limiting).

## Bloco B — Preparação comercial

1. **AUD-121-005** — Decisão explícita sobre qual conjunto de preços/limites aplicar (proposta vs. valores reconciliados reais) e consolidação em uma única fonte de verdade.
2. **AUD-121-002** — Decidir se a regra "Pipeline fora do BASICO" ainda é intenção válida; se sim, corrigir o gate (`crm`→`pipeline`) — esforço pequeno.
3. **AUD-121-003** — Decidir, módulo a módulo, implementar gating real ou remover diferenciação fictícia dos 11 módulos decorativos do catálogo.
4. **AUD-121-006** — Desenhar e implementar comissão configurável por imobiliária (feature nova, esforço grande).
5. **AUD-121-017** — Reconhecer explicitamente o modelo de vendas assistidas (sem billing self-service) como a realidade operacional do lançamento, ou decidir investir em integração de pagamento antes.
6. **AUD-121-012** — Confirmar com produto se a ausência de exclusão real de imóvel (só status) é intencional.

## Bloco C — Operação e segurança

1. **AUD-121-011** — Testar domínio customizado real contra CNAME antes de oferecer a clientes.
2. **AUD-121-009** — Avaliar CSRF dedicado para rotas REST autenticadas mais sensíveis.
3. **AUD-121-010** — Decidir se a visão de equipe do CRM precisa de segregação por responsável antes do lançamento para imobiliárias maiores.
4. **AUD-121-018** — Considerar versionar/documentar a configuração de deploy da DigitalOcean.
5. Confirmar mecanismo (ou ausência documentada) de exclusão individual de dados pessoais (LGPD) fora da exclusão de organização inteira.

## Bloco D — Melhorias posteriores

1. **AUD-121-013** — Teste E2E de responsividade para `/platform`.
2. **AUD-121-014** — Reduzir uso de `waitForTimeout` em testes E2E, substituindo por espera sobre estado observável.
3. **AUD-121-015** — Reorganizar a suíte E2E para reduzir pressão de recurso tardia (mover describe de `site-publico.spec.ts` ou ajustar timeout).
4. Auditoria de acessibilidade dedicada (axe-core ou similar).
5. Considerar `PlanLimit` agregado de armazenamento total por organização, antes de aumentar limites de imóveis/fotos.
6. Pré-requisitos da Imobiliária Demo (`isDemo`, gate de e-mail por organização) — ver `11-IMOBILIARIA-DEMO.md`.

**Nenhuma implementação deste roadmap deve começar sem aprovação explícita do proprietário.**
