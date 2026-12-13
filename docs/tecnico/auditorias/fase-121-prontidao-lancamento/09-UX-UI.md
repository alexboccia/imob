# 09 — UX/UI

## Consistência visual e responsividade

Componentes compartilhados em `src/components/ui/` (padrão shadcn/ui-like), reutilizados em `/app` e `/platform`. Tailwind v4 (config via CSS, sem `tailwind.config.*` na raiz — coerente com a nota de breaking changes do `AGENTS.md`). Teste E2E de responsividade existe para `/app` (`admin-responsivo.spec.ts`), mas **não encontrado equivalente para `/platform`** (AUD-121-013) — pode ser aceitável se a área for assumidamente desktop-only, mas essa decisão não está documentada.

## Formulários

Validação via Zod (29 arquivos), não `react-hook-form` — formulários são Server Actions (`<form action={...}>`) com validação no servidor, consistente com a arquitetura "Server Actions first". Mensagens de erro em português, claras e específicas (não genéricas) — confirmado em `entitlements.ts`, `clientes/actions.ts`, `upload-validation.ts`.

## Estados vazios e de carregamento

Padrões de "nenhum encontrado" presentes em pelo menos 20 páginas/componentes, implementados inline por tela (sem componente "EmptyState" centralizado — consistência exata entre telas não auditada em profundidade). Loading/skeleton presente em várias telas assíncronas (login, organizações, tarefa de limpeza, comparador, favoritos, busca global), não exaustivamente verificado em toda tela.

## Feedback de ações

Toast via `sonner`, integrado em ambos os layouts raiz. Confirmação de exclusão da operação mais destrutiva (organização) exige digitar o slug exato — padrão de confirmação forte. Rigor equivalente em exclusões menos destrutivas (imóvel — que, aliás, não existe; cliente) não auditado individualmente.

## Acessibilidade

`aria-label` presente em 62 arquivos `.tsx` — presença real confirmada, mas cobertura completa não verificável com a profundidade desta auditoria (sem medição de proporção de elementos interativos com/sem label, sem teste com leitor de tela). Recomenda-se auditoria de acessibilidade dedicada (axe-core ou similar) antes do lançamento, se for requisito.

## Experiência por papel

Separação forte e completa entre `/app` (corretor/admin de imobiliária) e `/platform` (Super Admin) — aplicações distintas com login, layout, cookies e middleware separados, não a mesma tela com toggle. Dentro de `/app`, a diferenciação é por permissão em tela compartilhada (OWNER/ADMIN/MANAGER/ASSISTANT/BROKER controlam o que cada um pode fazer), não por páginas inteiras diferentes. Dívida de UX/dados conhecida e assumida pela própria equipe: a autorização de "visão de equipe" decide quem vê a agregação, mas não restringe o acesso aos dados individuais (AUD-121-010).

## Clareza de recursos por plano

**Confirmado: mensagens específicas e orientadas à ação**, nunca erro genérico, quando um limite é atingido:
- "Seu plano permite até {limite} imóveis ativos. Encerre ou remova um imóvel, ou faça upgrade de plano, para cadastrar um novo."
- Mesma estrutura para usuários e fotos por imóvel.
- Módulo bloqueado: card informativo permanente ("Disponível em planos superiores — fale com a gente para fazer upgrade") no lugar da funcionalidade, não um erro.

Observação de produto: a mensagem sugere "faça upgrade de plano", mas não existe upgrade self-service (ver `10-ONBOARDING.md`) — a resolução real depende de contato com o time comercial.

## Achados relevantes para o relatório

- Ausência de teste E2E de responsividade para `/platform` (AUD-121-013).
- Dívida de visão de equipe no CRM (AUD-121-010) — mais um achado de segregação de dados do que de UX pura, mas afeta a experiência percebida de privacidade entre colegas.
- Mensagens de limite de plano sugerem uma ação ("upgrade") que não é self-service — pequena inconsistência de expectativa, não um bug.
