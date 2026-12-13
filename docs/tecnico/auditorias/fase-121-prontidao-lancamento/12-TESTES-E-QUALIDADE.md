# 12 — Testes e qualidade

## Cobertura

278 arquivos de teste (unitário + integração + E2E) no total. Resultados já confirmados na Fase 120 (não reexecutados integralmente nesta fase, por instrução do briefing): 3784 testes unitários/integração (196 arquivos) aprovados; 1496/1497 E2E aprovados.

## Qualidade geral

- `.skip`/`.todo`: apenas **1 ocorrência** em toda a base (`configuracoes.spec.ts:947`), um skip condicional de runtime, legítimo. Nenhum `describe.skip`/`xtest` encontrado.
- `waitForTimeout`: ~15 ocorrências em testes E2E, todas com comentário justificando (debounce de UI conhecido) — padrão aceitável mas estruturalmente mais exposto a flake do que `expect.poll`/`waitFor` sobre estado observável (AUD-121-014).

## Investigação do flake de `site-publico.spec.ts` (execução conjunta da Fase 120)

Teste: "entre 640 e 767px o menu fica no hamburguer..." (~linha 763), falhou com timeout de `page.goto` na execução conjunta, passou isolado em 840ms.

**Causa provável investigada (não apenas presumida)**: a suíte roda sequencialmente (`fullyParallel: false, workers: 1`) contra um único processo `next start` compartilhado por ~1497 testes, com teto de heap explícito. O teste que falhou roda tarde na ordem sequencial, depois de centenas de testes anteriores já terem exercitado o mesmo processo (incluindo testes pesados de upload/imagem). O teste em si não depende de estado de outro teste (só verifica CSS/layout do header com um `page.goto` simples) — mais consistente com pressão de recurso acumulada no processo compartilhado do que com um problema de isolamento do teste.

**Impacto real**: artefato de ambiente local/CI sob carga sequencial prolongada, **não um risco de produção** (não há 1497 testes rodando contra o mesmo processo em produção real). Risco residual é só para o pipeline de CI, podendo se repetir com mais frequência se a suíte continuar crescendo (AUD-121-015).

**Não tratado como flake irrelevante apenas por ter passado isolado** — causa e impacto foram investigados antes de classificar.

## Cobertura de cenários críticos — confirmados com testes dedicados

- **Isolamento multi-tenant**: `tests/e2e/tenant-isolation.spec.ts` (teste explícito de usuário de org A não acessar edição de usuário de org B → 404). Cobertura adicional distribuída por feature em pelo menos 19 arquivos de teste de integração.
- **Limites de plano aplicados de fato**: `tests/e2e/entitlements.spec.ts` testa tanto a UI (menu bloqueado) quanto o enforcement server-side direto (acesso por URL direta também bloqueado).

## Lacunas de cobertura identificadas nesta auditoria

- `deletarOrganization` (operação mais destrutiva do sistema) sem teste de integração dedicado (AUD-121-004).
- Guardas críticas de gestão de usuários (último admin ativo, autoescalação de papel) sem teste de integração dedicado encontrado.
- `/platform` sem teste E2E de responsividade equivalente ao de `/app` (AUD-121-013).

## Avaliação geral

Base de testes sólida e disciplinada (quase nenhum teste desabilitado, flake real investigado e explicado, não ignorado). As lacunas encontradas são específicas e pontuais (operações destrutivas/guardas de segurança sem teste dedicado), não um padrão geral de cobertura fraca.
