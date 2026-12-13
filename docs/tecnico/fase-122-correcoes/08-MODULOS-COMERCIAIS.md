# 08 — Módulos comerciais decorativos

Mapeado para: **AUD-121-003** (status: **investigado; 1 de 11 corrigido — Pipeline, ver `03-SEPARACAO-CRM-PIPELINE.md`; os demais 10 permanecem decorativos, por decisão deliberada de não inventar regra comercial sem aprovação**).

## Investigação feita, módulo por módulo

Confirmado por `grep` que, dos 17 módulos do catálogo, só 4 têm alguma leitura real no código (`crm`, `custom-domain`, `email-domain`, `email`). Dos 11 restantes classificados como decorativos pela Fase 121, o Pipeline já tinha diretriz comercial **explícita e repetida** ("Pipeline não deve fazer parte do BASICO") nos dois briefings — por isso foi corrigido (seção 03). Para os outros 10, a investigação funcionalidade-a-funcionalidade deu o seguinte resultado:

| Módulo | Funcionalidade prometida pelo nome | Existe backend/feature real por trás? | Decisão |
|---|---|---|---|
| `leads` | Fila de triagem de novos contatos | Sim — `/app/novos-contatos` existe, mas não checa nenhum módulo hoje (acessível a qualquer organização) | Decisão comercial pendente: se a intenção é restringir, falta mandato explícito como o do Pipeline |
| `agenda` | Agendamentos/visitas | Sim — `/app/agenda`, já gated por `"crm"` (nav: `modulo: "crm"`) | Ambíguo: pode ser intencional (agenda é parte do CRM) ou o mesmo tipo de bug do Pipeline. **Sem diretriz explícita como a do Pipeline, não alterado** — ver risco abaixo |
| `financeiro` | Comissões/financeiro do corretor | Sim — `/app/minhas-comissoes`, gated por `"crm"` | Mesma ambiguidade do item acima |
| `marketing` | — | Não encontrada nenhuma feature correspondente | Puramente decorativo — nada a gatear |
| `ia` | Inteligência artificial | `AiUsage` existe no schema, mas nenhuma feature de IA real encontrada em uso | Puramente decorativo |
| `relatorios` | Relatórios/analytics | Sim — `/app/analytics`, gated por `"crm"` | Mesma ambiguidade de `agenda`/`financeiro` |
| `integracoes` | Integrações externas | Nenhuma feature de integração de terceiros encontrada | Puramente decorativo |
| `billing` | Cobrança | `/app/assinatura` existe mas é só informativo (sem contratação self-service, ver `10-ONBOARDING.md`) — não controlado por módulo | Puramente decorativo |
| `portais` | Publicação em portais imobiliários | `PortalListing` existe no schema, mas sem fluxo de publicação de fato implementado | Puramente decorativo |
| `whatsapp` | Contato via WhatsApp | Botões de WhatsApp existem no site público e no CRM, sempre disponíveis, nunca gated por módulo | Puramente decorativo |

## Por que não gatear `agenda`/`financeiro`/`relatorios` também

Diferente do Pipeline, **nenhum dos dois briefings (Fase 121 ou Fase 122) afirma explicitamente que Agenda, Financeiro ou Relatórios devem ficar fora do BASICO**. O Pipeline tinha uma diretriz repetida e inequívoca; estes três não têm nenhuma. Gatear agora, sem mandato, teria dois riscos reais: (1) quebrar o uso diário de organizações BASICO que já usam Agenda/Comissões/Analytics normalmente, sem aviso nem aprovação comercial; (2) inventar uma regra de negócio que ninguém pediu — exatamente o que a seção 11 do briefing proíbe ("não simular funcionalidade completa... quando faltar decisão, registrar a decisão pendente").

## Verificação da preocupação de "falsa indicação de funcionalidade disponível"

Investigado se a tela de edição de planos (`/platform/plans/[id]/editar`) expõe algum controle (checkbox/toggle) para estes módulos que daria ao Super Admin uma falsa sensação de controle. **Confirmado que não**: `EditarPlanoForm.tsx`/`[id]/actions.ts` só editam os 4 limites de `FEATURES_EDITAVEIS_PLANO` (PROPERTIES/USERS/PHOTOS_PER_PROPERTY/CRM_CLIENTS) — os módulos aparecem na tela de **detalhe** do plano (`[id]/page.tsx`) só como badges somente-leitura, nunca como um controle editável. Não existe, hoje, nenhum botão que "aparenta funcionar, mas não executa operação real" para estes módulos — a preocupação da seção 11 do briefing não se materializa como um problema de interface, só como linhas de dados (`PlanModule`) sem efeito.

## Decisão registrada (nenhuma simulação criada)

Para os 9 módulos sem feature nenhuma por trás (`marketing`, `ia`, `integracoes`, `billing`, `portais` — mais `leads`, embora este tenha uma feature real não gated) e para os 2 com feature mas sem mandato de restrição (`agenda`, `financeiro`, `relatorios`), nenhuma simulação de funcionalidade foi criada, nenhum estado de indisponibilidade falso foi adicionado, e o layout existente foi integralmente preservado. A decisão pendente (implementar gating real quando houver mandato comercial, ou remover a diferenciação fictícia do catálogo) está registrada no roadmap (ver `14-PENDENCIAS-LANCAMENTO.md`).
