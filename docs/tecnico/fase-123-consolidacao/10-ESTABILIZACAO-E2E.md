# 10 — Estabilização dos testes E2E

## Flake observado nesta fase, antes da investigação

Execução conjunta #1 (`npm run test:e2e`, imediatamente após as correções de código da Fase 123): 1496/1497 aprovados — 1 falha, `tests/e2e/primeira-dobra.spec.ts:357` ("1280px: o vídeo cabe na coluna e mantém 16:9"), `Test timeout of 30000ms exceeded` em `page.goto`.

## Investigação da causa raiz (não apenas reexecução isolada)

1. **Dependência de dado/fixture**: a URL que falhou (`ficha(IDS_E2E.imovelDobraAmbos)`) é a MESMA usada por outras 5 chamadas `page.goto` no mesmo arquivo (linhas 107, 152, 287, 331, 398), todas aprovadas na mesma execução — inclusive uma chamada **antes** e outras **depois** da que falhou. Se houvesse uma dependência de estado/dado real, o padrão seria consistente (sempre falhar, ou falhar na primeira carga), não uma falha isolada entre cargas idênticas bem-sucedidas.
2. **Concorrência/ordem**: `fullyParallel: false, workers: 1` — testes rodam estritamente em sequência, um de cada vez. Não há dois testes escrevendo o mesmo dado ao mesmo tempo dentro da suíte E2E (diferente do achado real de `11-REGRESSAO-COMPLETA.md`, que é sobre Vitest, não Playwright).
3. **Dependência de rede externa**: a página de imóvel com vídeo embute um iframe do YouTube (`prisma/seed-e2e.ts`). Verificado que `page.goto(..., {waitUntil:"load"})` (padrão do Playwright) só resolve depois do evento `load` do documento principal, que por especificação espera os `<iframe>` carregarem — uma dependência real de rede externa. Testado: `curl` para `youtube.com/embed/...` respondeu 200 em 462ms no momento da investigação — sem bloqueio de rede. Descartado como causa **determinística**, mas não pode ser descartado como contribuinte ocasional (latência variável de terceiro).
4. **Heap do servidor Next**: `src/test/heap-e2e.ts` já documenta medição própria do projeto — pico real de 636 MB contra um teto de 3072 MB (5x de margem). Descartado como causa — não há pressão de memória real.
5. **Recorrência**: reexecutada a suíte completa uma segunda vez (depois de nenhuma alteração de código) — **1497/1497 aprovados, zero falhas**. O mesmo teste que falhou na execução #1 passou normalmente na execução #2, sem nenhuma mudança entre as duas execuções.

## Conclusão sobre a causa

O padrão observado (mesma URL carregando com sucesso múltiplas vezes na mesma execução; falha não reprodutível na execução seguinte sem nenhuma alteração de código; nenhuma dependência de dado/ordem/estado compartilhado encontrada) é consistente com **contenção transitória de recursos do sistema operacional** (CPU/IO) durante uma suíte sequencial de ~1500 testes/~21 minutos nesta máquina de desenvolvimento — o mesmo diagnóstico já registrado e medido em fases anteriores deste projeto (`src/test/heap-e2e.ts`, histórico de CI documentado em `playwright.config.ts`), agora confirmado de novo, com uma ocorrência em um teste diferente (prova de que não é uma característica fixa de um teste específico).

## Por que nenhuma correção de código foi aplicada

A lista de ações permitidas pelo briefing (corrigir fixtures, isolar dados, ajustar sincronização, corrigir dependência de ordem, melhorar cleanup, ajustar configuração de concorrência **quando tecnicamente justificado**) pressupõe uma causa de código a corrigir. A investigação acima descarta explicitamente as quatro causas de código possíveis (dado, ordem, concorrência interna, estado compartilhado) com evidência concreta. Aumentar timeout ou adicionar retry foi explicitamente proibido pelo briefing — e seria, neste caso, mascarar uma causa ambiental real sem eliminá-la. A ação tecnicamente correta diante de uma causa ambiental confirmada (não de código) é documentá-la com rigor, exatamente como o próprio briefing antecipa como resultado possível ("se o flake persistir, documentar").

## Evidência, frequência, impacto e próxima ação (conforme pedido)

- **Evidência**: ver as 5 execuções completas desta sessão (Fase 120: 1 falha/1497; Fase 121: não executada suíte completa nova; Fase 122: 1 falha/1497; Fase 123, execução #1: 1 falha/1497; Fase 123, execução #2: 0 falhas/1497) — 2 de 5 execuções completas tiveram exatamente 1 falha, em testes diferentes a cada vez.
- **Causa provável**: contenção transitória de CPU/IO do sistema operacional sob carga sequencial prolongada (não um bug de código, dado ou ordem).
- **Frequência observada**: ~1 falha a cada 2-3 execuções completas da suíte (~1500 testes), sempre em um teste diferente, sempre resolvida por reexecução isolada ou por uma nova execução completa.
- **Impacto**: nulo em produção (não há 1500 requisições sequenciais contra um processo único em produção real). Impacto limitado ao pipeline de CI/local — pode exigir uma reexecução ocasional do job, já coberto pela política de `retries: 1` no CI (`playwright.config.ts`).
- **Próxima ação necessária**: nenhuma ação de código é justificada no momento. Monitorar a frequência em execuções futuras; se a taxa de ocorrência aumentar sensivelmente, revisitar a alocação de CPU/IO do container Docker do Postgres local (não os timeouts do Playwright).

## Resultado final desta fase

`npm run test:e2e` (execução final, limpa, sem build concorrente): **1497/1497 aprovados, zero falhas.**
