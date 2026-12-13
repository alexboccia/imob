# 00 — Resumo executivo — Fase 121: Auditoria de prontidão para lançamento

**Veredito: FASE 121 — AUDITORIA DE PRONTIDÃO CONCLUÍDA, COM DIAGNÓSTICO, MATRIZ COMERCIAL E ROADMAP PRIORIZADO PARA LANÇAMENTO.**

Esta fase foi exclusivamente de auditoria. Nenhum código, schema, plano, preço ou dado foi alterado; nenhuma organização foi criada; nenhum commit, push, deploy ou migration foi executado.

## A. Veredito geral

**O sistema não está pronto para lançamento comercial irrestrito hoje, mas está muito próximo.** A arquitetura de isolamento multi-tenant — o risco mais crítico de um SaaS deste tipo — não apresentou nenhuma falha de segurança comprovada. Os bloqueios reais são: (1) decisões comerciais pendentes (preços/limites, regra de Pipeline, módulos decorativos, comissão), (2) publicação da Fase 120-D/E (pendente de credencial rotacionada e backup real), e (3) ausência total de cobrança recorrente (modelo é hoje de vendas assistidas, não self-service).

## B. Maturidade por área

| Área | Estado |
|---|---|
| Arquitetura | Pronto |
| Segurança | Pronto (com 2 itens P2 de confirmação operacional) |
| Multi-tenant | Pronto (1 item P1 de risco estrutural, sem exploração comprovada) |
| Imóveis | Parcialmente pronto |
| CRM | Pronto |
| Pipeline | Não pronto (segmentação comercial inefetiva) |
| Planos | Parcialmente pronto (enforcement de limites ok; módulos majoritariamente decorativos) |
| Administração | Pronto (exceto 120-D/E, não publicadas) |
| UX/UI | Parcialmente pronto |
| Banco | Pronto (localmente); Neon de produção não verificado por API |
| Infraestrutura | Parcialmente pronto |
| Custos | Não verificável (sem dados reais de tarifa/volume) |
| Onboarding | Parcialmente pronto (sem self-service de billing) |

## C. Quantidade de achados

| Severidade | Quantidade |
|---|---|
| P0 | 0 |
| P1 | 8 |
| P2 | 7 |
| P3 | 5 |
| **Total** | **20** |

Nenhum achado P0 (crítico de segurança/perda de dados) foi encontrado. Ver `14-REGISTRO-DE-ACHADOS.md` para o detalhamento completo de cada um.

## D. Principais riscos (10 mais importantes)

1. **AUD-121-001** — 6 modelos de tenant fora da guarda automática de isolamento (risco de manutenção, não exploração comprovada).
2. **AUD-121-002** — Regra comercial "Pipeline fora do BASICO" não aplicada no código.
3. **AUD-121-003** — 11 de 17 módulos comerciais são decorativos (zero enforcement).
4. **AUD-121-004** — Exclusão de organização sem teste de integração dedicado.
5. **AUD-121-005** — Dois conjuntos de preços/limites conflitantes no código, divergentes da proposta.
6. **AUD-121-006** — Comissão configurável por imobiliária não implementada.
7. **AUD-121-017** — Ausência total de cobrança recorrente (sem Stripe, sem self-service).
8. **AUD-121-019** — Fase 120-D/E implementada e testada, nunca publicada.
9. **AUD-121-007** — Rate limiting fail-open se Upstash não estiver configurado em produção.
10. **AUD-121-016** — Credencial de produção exposta duas vezes, rotação ainda pendente.

## E. Planos comerciais — diferenças entre implementação e proposta

Preços reais no código (R$99/249/499) divergem da proposta em estudo (R$99/199/349) — a proposta é uma **redução** de preço no PRO/PREMIUM. Limites de imóveis/usuários da proposta são maiores que os reais. CRM_CLIENTS é idêntico entre real e proposta. A regra "Pipeline fora do BASICO" e "comissão configurável" são diretrizes de negócio **não implementadas** no código, apesar de existirem estruturas parciais (módulo cadastrado, mas não lido). Ver `04-PLANOS-COMERCIAIS.md`.

## F. Custos — riscos de sustentabilidade

Sem acesso a tarifas reais de provedor nesta auditoria, não é possível declarar os preços-alvo como sustentáveis ou insustentáveis. O que pode ser dito com confiança: a proposta combina **redução de preço** com **aumento de limites**, o que pressiona a margem na direção mais desfavorável, independentemente do custo real de R2/Neon/DigitalOcean. Recomenda-se cotação real antes de aplicar a proposta. Ver `05-CUSTOS-E-ESCALABILIDADE.md`.

## G. Fase 120 — o que ainda impede a ativação completa

- **120-B (compressão)**: código pronto, aguardando validação visual humana com fotos reais autorizadas — nunca contornada.
- **120-D/E (limpeza de storage, inventário de órfãos)**: implementadas e testadas localmente, nunca commitadas/publicadas — aguardando rotação de credencial + backup real de produção validado.
- **120-A/C**: já em produção, sem pendência.

## H. Roadmap — sequência recomendada

Bloco A (bloqueantes): rotação de credencial → backup/restore real → publicar 120-D/E; validação visual da compressão; corrigir guarda de tenant-scoping; testar exclusão de organização; confirmar Upstash.
Bloco B (comercial): decidir preços/limites finais; corrigir ou aceitar a regra de Pipeline; decidir sobre módulos decorativos; decidir sobre comissão e sobre o modelo de vendas assistidas.
Bloco C (operação/segurança): testar domínio customizado; avaliar CSRF dedicado; decidir sobre segregação de CRM.
Bloco D (melhorias futuras): acessibilidade, robustez de testes E2E, Imobiliária Demo.
Ver `15-ROADMAP-DE-CORRECOES.md` para o detalhamento completo.

## I. Pendências de lançamento — checklist final

Ver `16-CHECKLIST-DE-LANCAMENTO.md` para a lista completa dividida em técnico/comercial/operacional/não-bloqueante.

## J. Integridade do repositório

- Nenhuma alteração de código, schema, plano, preço ou dado realizada nesta fase.
- Nenhuma organização criada; Imobiliária Demo não criada.
- Nenhum commit, push, deploy ou migration executado.
- Nenhum acesso a banco de produção; credencial exposta nunca utilizada.
- Trabalho local da Fase 120 preservado integralmente, sem alteração.
- Drift pré-existente não tocado.
- Documentação desta fase criada exclusivamente em `docs/tecnico/auditorias/fase-121-prontidao-lancamento/`.

**Esta auditoria aguarda análise e aprovação do proprietário antes de qualquer implementação de correção. Não iniciar a Fase 122 automaticamente.**
