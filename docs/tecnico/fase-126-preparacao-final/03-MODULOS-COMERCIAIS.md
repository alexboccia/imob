# 03 — Módulos comerciais pendentes

Classificação da Fase 125 (02-MODULOS-COMERCIAIS.md) revalidada nesta fase — nenhuma mudança de classificação.

| Módulo | Estado atual | Bugs encontrados | Requisitos suficientes? | Ação nesta fase |
|---|---|---|---|---|
| leads | Funcional, sem gate | Nenhum | N/A — já funciona | Nenhuma |
| agenda | Funcional, sem gate | Nenhum | N/A | Nenhuma |
| financeiro | Funcional, sem gate | Nenhum | N/A | Nenhuma |
| relatorios | Funcional, sem gate | Nenhum | N/A | Nenhuma |
| whatsapp | Funcional, universal | Nenhum | N/A | Nenhuma |
| marketing | Decorativo | Nenhum (nada a ter bug) | Não — sem definição de produto | Nenhuma |
| ia | Decorativo | Nenhum | Não | Nenhuma |
| integracoes | Decorativo | Nenhum | Não | Nenhuma |
| portais | Decorativo (schema preparado) | Nenhum | Não — falta escolha de quais portais | Nenhuma |
| billing | Arquitetura sem integração | Nenhum | Não — falta provedor | Nenhuma |

## Interfaces enganosas — reconfirmado, nenhuma encontrada

Reconfirmado nesta fase (Fase 124/125 já haviam investigado): nenhum botão sem ação, formulário sem persistência, ou dado fictício apresentado como real em nenhuma tela ligada a estes 10 módulos.

## Decisão necessária, por módulo que depende de uma

- **marketing/ia/integracoes/portais**: definição completa de produto (o que cada um faria) — sem isso, implementar seria inventar funcionalidade.
- **billing**: escolha de provedor + regras comerciais (ver `06-BILLING.md`).
- **leads/agenda/financeiro/relatorios/whatsapp**: nenhuma decisão é necessária para o lançamento — só se o proprietário decidir, no futuro, diferenciá-los por plano (correção pequena, mesmo padrão já aplicado ao Pipeline).

## Não é obrigatório implementar todos antes do lançamento

Fundamentação: nenhum dos dez bloqueia o funcionamento do produto no modelo de negócio atual (vendas assistidas, CRM/Pipeline já corretos). Os 4 decorativos são inofensivos (confirmado); os 5 funcionais sem diferenciação já entregam valor real; billing só bloqueia um modelo futuro de monetização ainda não decidido.
