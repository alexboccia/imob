# 01 — Inventário dos dez módulos pendentes

Os dez módulos foram localizados exatamente como a Fase 122 (`08-MODULOS-COMERCIAIS.md`) os registrou: `leads`, `agenda`, `financeiro`, `marketing`, `ia`, `relatorios`, `integracoes`, `billing`, `portais`, `whatsapp`. Cada um foi reconfirmado no código nesta fase, não apenas copiado da documentação anterior.

## leads

1. **Objetivo**: diferenciar comercialmente a triagem de novos contatos.
2. **Tela existente**: `/app/novos-contatos` — real, funcional.
3. **Backend**: Server Actions próprias em `src/app/app/novos-contatos/` (confirmado existir e operar sobre `Interaction`/`Person`).
4. **APIs**: nenhuma rota REST própria — só Server Actions.
5. **Modelos Prisma**: `Interaction`, `Person` (nenhum modelo exclusivo).
6. **Permissões**: gated por `"crm"`, não por `"leads"`.
7. **Dependências**: CRM.
8. **Estado funcional**: **funcional**, mas o módulo comercial `"leads"` nunca é lido por `hasModule()` — confirmado por `grep` nesta fase.
9. **Sem decisão comercial**: nenhuma — a tela já funciona para qualquer organização com CRM.
10. **Dependente de aprovação**: decidir se deve ser restrito a partir de algum plano.
11. **Impacto na comercialização**: baixo — a feature já entrega valor hoje, só não diferencia planos.

## agenda

1. **Objetivo**: agendamento de visitas/atividades.
2. **Tela**: `/app/agenda` — real, funcional, extensamente testada.
3. **Backend**: `ScheduledActivity`, Server Actions próprias.
4. **APIs**: nenhuma própria.
5. **Modelos**: `ScheduledActivity`.
6. **Permissões**: gated por `"crm"` (nav: `modulo: "crm"`), não por `"agenda"`.
7. **Dependências**: CRM.
8. **Estado funcional**: **funcional**, módulo comercial `"agenda"` nunca lido.
9. **Sem decisão comercial**: nenhuma.
10. **Dependente de aprovação**: igual ao item `leads` — não há mandato explícito de restringir Agenda por plano, diferente do que existiu para Pipeline.
11. **Impacto**: baixo.

## financeiro

1. **Objetivo**: carteira de comissões do corretor.
2. **Tela**: `/app/minhas-comissoes` — real, funcional, bem testada (4 arquivos unitários + 4 de integração, por `comissao*.ts`).
3. **Backend**: `src/lib/comissao-a-receber.ts`, `PropertyInterestParticipant`/`Payment`.
4. **APIs**: nenhuma própria.
5. **Modelos**: `PropertyInterestParticipant`, `PropertyInterestParticipantPayment`.
6. **Permissões**: gated por `"crm"` (comentário no código: "mesmo portão de módulo do resto do CRM e NENHUM recorte por papel").
7. **Dependências**: CRM, negociações.
8. **Estado funcional**: **funcional**, módulo `"financeiro"` nunca lido.
9. **Sem decisão comercial**: nenhuma.
10. **Dependente de aprovação**: idem.
11. **Impacto**: baixo.

## marketing

1. **Objetivo**: declarado no catálogo, sem feature correspondente identificada.
2. **Tela**: nenhuma encontrada.
3. **Backend**: nenhum.
4. **APIs**: nenhuma.
5. **Modelos**: nenhum exclusivo.
6. **Permissões**: nenhuma checagem em código.
7. **Dependências**: nenhuma implementada.
8. **Estado funcional**: **decorativo** — confirmado, nenhuma funcionalidade por trás.
9. **Sem decisão comercial**: nada a concluir — não há funcionalidade.
10. **Dependente de aprovação**: definição completa de produto (o que seria "marketing" no CRM).
11. **Impacto**: nenhum no lançamento inicial — não bloqueia nada, porque nada promete.

## ia

1. **Objetivo**: inteligência artificial.
2. **Tela**: nenhuma.
3. **Backend**: `AiUsage` existe no schema (contador), mas nenhuma feature de IA real usa esse modelo em nenhuma Server Action ou componente.
4. **APIs**: nenhuma.
5. **Modelos**: `AiUsage` (não utilizado em nenhum fluxo real).
6. **Permissões**: nenhuma.
7. **Dependências**: nenhuma.
8. **Estado funcional**: **decorativo**.
9-11: mesma situação de `marketing`.

## relatorios

1. **Objetivo**: relatórios/analytics gerenciais.
2. **Tela**: `/app/analytics` — real, funcional, com cobertura de teste extensa.
3. **Backend**: `src/lib/analytics-comercial.ts`, `analytics-tracking.ts`.
4. **APIs**: `/api/analytics/evento` (tracking público).
5. **Modelos**: `PropertyAnalyticsEvent`, `Interaction`.
6. **Permissões**: gated por `"crm"`.
7. **Dependências**: CRM.
8. **Estado funcional**: **funcional**, módulo `"relatorios"` nunca lido.
9-11: mesma situação de `agenda`/`financeiro` — funcional, sem restrição comercial efetiva, sem mandato para criar uma.

## integracoes

1. **Objetivo**: integrações externas (portais, serviços terceiros).
2. **Tela**: nenhuma.
3. **Backend**: nenhum.
4. **Modelos**: nenhum exclusivo.
5. **Estado funcional**: **decorativo**.
6-10: mesma situação de `marketing`/`ia`.

## billing

1. **Objetivo**: cobrança recorrente.
2. **Tela**: `/app/assinatura` — real, mas deliberadamente informativa ("HONESTIDADE DELIBERADA: não existe contratação dentro do produto ainda").
3. **Backend**: `Subscription`/`Invoice`/`Payment`/`BillingEvent` (schema) + `src/lib/billing/provider.ts` (arquitetura da Fase 122, sem integração).
4. **APIs**: nenhuma de pagamento.
5. **Modelos**: os 4 acima.
6. **Permissões**: não gated por `"billing"` — `/app/assinatura` é acessível a qualquer organização.
7. **Dependências**: decisão de provedor de pagamento.
8. **Estado funcional**: **bloqueado por decisão comercial** — a arquitetura técnica existe, a decisão de integração não.
9. **Sem decisão comercial**: nada a implementar sem provedor escolhido.
10. **Dependente de aprovação**: escolha de provedor, regras de cobrança, inadimplência, reembolso.
11. **Impacto**: alto para monetização recorrente real, mas **não bloqueante** para o modelo atual de vendas assistidas (ver `05-JORNADA-CONTRATACAO.md`).

## portais

1. **Objetivo**: publicação de imóveis em portais imobiliários externos (ex.: OLX, ZAP).
2. **Tela**: nenhuma.
3. **Backend**: `PortalListing` existe no schema (confirmado), mas sem nenhuma Server Action que o crie, liste ou sincronize — nenhum call site de escrita encontrado.
4. **Modelos**: `PortalListing` (presente, não utilizado).
5. **Estado funcional**: **decorativo** (schema preparado, zero implementação).
6-10: definição de quais portais integrar e protocolo de sincronização — decisão de produto/negócio, fora do escopo técnico desta fase.
11. **Impacto**: nenhum no lançamento inicial.

## whatsapp

1. **Objetivo**: contato via WhatsApp.
2. **Tela**: botões de WhatsApp existem no site público e no CRM (`linkWhatsApp`, `src/lib/whatsapp.ts`), sempre disponíveis.
3. **Backend**: `src/lib/whatsapp.ts`, `src/lib/plataforma-suporte.ts`.
4. **Modelos**: nenhum exclusivo (telefone/whatsapp em `OrganizationSettings`).
5. **Permissões**: nenhuma checagem de módulo — disponível para qualquer organização, independente de plano.
6. **Estado funcional**: **funcional**, mas nunca gated por `"whatsapp"` — é tratado como recurso universal do produto, não como diferenciador de plano.
7-11: decisão de se deveria ser restrito por plano (hoje não é, e funciona bem assim).

## Classificação final

| Módulo | Classificação |
|---|---|
| leads | Funcional e homologado (sem diferenciação de plano) |
| agenda | Funcional e homologado (sem diferenciação de plano) |
| financeiro | Funcional e homologado (sem diferenciação de plano) |
| relatorios | Funcional e homologado (sem diferenciação de plano) |
| whatsapp | Funcional e homologado (recurso universal, não diferenciado) |
| marketing | Decorativo |
| ia | Decorativo |
| integracoes | Decorativo |
| portais | Decorativo (schema preparado, zero implementação) |
| billing | Bloqueado por decisão comercial |

## Conclusão

**Nenhum dos dez precisa ser "desenvolvido integralmente" antes do lançamento.** Cinco já são funcionais e usados — a única lacuna é comercial (não diferenciam planos, mas isso nunca foi mandatado como o foi para o Pipeline). Quatro são genuinamente decorativos, sem feature nenhuma por trás — corretamente ausentes de qualquer promessa na interface (ver `04-INTERFACES-COMERCIAIS.md`). Um (billing) tem arquitetura pronta, aguardando decisão comercial de provedor.
