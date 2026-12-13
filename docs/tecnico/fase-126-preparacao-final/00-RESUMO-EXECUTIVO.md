# 00 — Resumo executivo — Fase 126: Resolução integral das pendências e preparação final

**Veredito: FASE 126 — ENGENHARIA LOCAL CONCLUÍDA, COM BLOQUEIOS OPERACIONAIS/COMERCIAIS PARA LANÇAMENTO.**

## O que foi resolvido nesta fase (não só documentado)

1. **Bug real corrigido**: o limite de usuários do plano nunca era revalidado no momento em que um convite é aceito (só na criação, que não eleva a contagem relevante) — uma organização podia terminar acima do seu limite de assentos só pela sequência normal convite→aceite. Corrigido em `src/app/app/convite/[token]/actions.ts`: a transação de ativação agora revalida o limite e, se excedido, reverte por completo — **o token permanece válido**, e a pessoa convidada recebe uma mensagem clara para contatar o administrador. Provado por teste novo, incluindo a confirmação de que uma vaga liberada permite a mesma tentativa funcionar depois.

2. **Nova duplicação encontrada e corrigida**: investigando a seção de planos, foi encontrada uma **terceira** cópia independente dos valores do plano STARTER (`scripts/bootstrap-starter-p9.ts`), além das duas já consolidadas na Fase 122 (`seed.ts` e `reconciliar-planos-p9.ts`). Os valores coincidiam hoje, mas era o mesmo risco de divergência silenciosa já materializado uma vez (o PRO perdendo `custom-domain`). Consolidada na mesma fonte única (`src/lib/plan-catalog.ts`).

3. **Infraestrutura da Imobiliária Demo preparada** (explicitamente autorizado localmente, organização real **não criada**): campo `Organization.isDemo` (migration aditiva, validada em 3 cenários), gate em `src/lib/email.ts` que impede qualquer e-mail real para uma organização demo (mesmo com `RESEND_API_KEY` configurada), filtro que oculta organizações demo por padrão em `/platform/organizations`, e `prisma/seed-demo.ts` atualizado para marcar a organização que ele gera.

## Inventário consolidado

20 itens no total (Fases 120-126), 11 resolvidos até agora. **Nenhum P0/P1 técnico remanescente.** Os únicos P0/P1 abertos são operacionais (rotação de credencial, publicação de 120-D/E) — dependentes de decisão do proprietário, não de engenharia. Ver `01-INVENTARIO-PENDENCIAS.md`.

## Testes

| Gate | Resultado |
|---|---|
| `npx tsc --noEmit` | Aprovado |
| `npm run lint` | Aprovado |
| `npm run build` | Aprovado |
| `npm run test` | **3827 testes, 202 arquivos, todos aprovados** |
| `npm run test:e2e` | **1499/1499 aprovados, zero falhas** — segunda execução consecutiva sem intermitência |

Migrations: 3 cenários validados com as 3 migrations pendentes (incluindo a nova desta fase), zero perda de dados em todos.

## Bloqueios remanescentes

- **Técnicos**: nenhum.
- **Operacionais**: rotação da credencial Neon (P0, decisão do proprietário); publicação de 120-D/E (P1); confirmação de Upstash; validação visual de compressão; monitoramento externo.
- **Comerciais**: preços/limites finais; provedor de billing; destino dos módulos decorativos/sem diferenciação.

Ver `17-BLOQUEIOS-REMANESCENTES.md` e `19-RELATORIO-FINAL.md` para o detalhamento completo.

## Integridade

HEAD `a570b6e` preservado — nenhum commit, push, deploy ou migration em produção. Fases 120 a 125 preservadas integralmente. Drift pré-existente (`src/app/layout.tsx`, `public/demo-fotos/`) intocado.

**Não iniciando a Fase 127 automaticamente.**
