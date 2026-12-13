# 02 — Os dez módulos comerciais (classificação final)

Nomes exatos (herdados da Fase 121/122, reconfirmados): `leads`, `agenda`, `financeiro`, `marketing`, `ia`, `relatorios`, `integracoes`, `billing`, `portais`, `whatsapp`.

| Módulo | Estado anterior (Fase 121) | Estado após Fase 124 | Funcionalidades implementadas | Ausentes | Dependências | Impacto no lançamento | Classificação |
|---|---|---|---|---|---|---|---|
| leads | Funcional, sem gate | Inalterado | `/app/novos-contatos` completo | Diferenciação por plano | CRM | Nenhum — já funciona | **C** — opcional |
| agenda | Funcional, sem gate | Inalterado | `/app/agenda` completo, testado | Diferenciação por plano | CRM | Nenhum | **C** |
| financeiro | Funcional, sem gate | Inalterado | `/app/minhas-comissoes` completo | Diferenciação por plano | CRM, negociações | Nenhum | **C** |
| relatorios | Funcional, sem gate | Inalterado | `/app/analytics` completo | Diferenciação por plano | CRM | Nenhum | **C** |
| whatsapp | Funcional, universal | Inalterado | Botões de contato em todo o produto | Diferenciação por plano (provavelmente nunca deveria ter) | Nenhuma | Nenhum | **C** |
| marketing | Decorativo | Inalterado | — | Tudo — não existe definição de produto | Definição de produto | Nenhum (não promete nada) | **C** |
| ia | Decorativo | Inalterado | — | Tudo | Definição de produto | Nenhum | **C** |
| integracoes | Decorativo | Inalterado | — | Tudo | Definição de produto | Nenhum | **C** |
| portais | Decorativo (schema preparado) | Inalterado | `PortalListing` no schema | Toda a sincronização/publicação real | Escolha de quais portais, protocolo | Nenhum | **C** |
| billing | Arquitetura sem integração | Inalterado | Contrato `BillingProvider`, tabela de estados | Provedor real, regras de inadimplência/reembolso | Decisão comercial + provedor | **Alto para autoatendimento pago; nulo para vendas assistidas** | **B** — importante, mas pode entrar depois |

## Recomendação por módulo

- **leads/agenda/financeiro/relatorios/whatsapp**: nenhuma ação necessária para o lançamento. Se o proprietário decidir diferenciar por plano no futuro, a correção é pequena (mesmo padrão já aplicado ao Pipeline).
- **marketing/ia/integracoes/portais**: nenhuma ação necessária — são inofensivos como estão (confirmado, sem nenhuma interface que prometa algo). Podem ser removidos do catálogo numa limpeza futura, sem pressa.
- **billing**: não bloqueia o lançamento no modelo de vendas assistidas atual. Bloqueia qualquer plano de monetização self-service — se essa for a meta de curto prazo, é o item de maior prioridade entre os dez.

## Bugs encontrados em funcionalidades já definidas

Nenhum bug novo foi encontrado nos 10 módulos nesta fase. O único achado de produto relevante (limite de usuários na aceitação de convite, ver `docs/tecnico/fase-124-comercializacao/03-PLANOS-E-LIMITES.md`) não pertence a nenhum destes dez módulos — é do mecanismo de convite/aceitação, parte do núcleo de gestão de usuários, não de um dos módulos comerciais pendentes.

## Nenhum módulo foi implementado automaticamente

Confirmado por `git diff`: nenhuma linha de código dos 10 módulos foi alterada nesta fase.
