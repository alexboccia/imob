# 12 — Módulos comerciais

## Reaproveitamento da matriz real (Fases 124/125/126)

Nenhuma reanálise desde o zero — classificação revisada para "essencial/importante/opcional" (nomenclatura desta fase).

| Módulo | Estado | Funcionalidades existentes | Dependências | Impacto no lançamento | Necessidade comercial | Classificação |
|---|---|---|---|---|---|---|
| CRM | Funcional, publicado | Completo (clientes, negociações, histórico) | Nenhuma | Alto — núcleo do produto | Alta | **Essencial** |
| Pipeline | Funcional, gated corretamente (PRO/PREMIUM) | Completo | CRM | Médio — diferencial comercial | Alta | **Essencial** |
| leads | Funcional, sem gate | Completo (`/app/novos-contatos`) | CRM | Baixo — já entrega valor | Baixa (diferenciar por plano) | **Opcional** |
| agenda | Funcional, sem gate | Completo | CRM | Baixo | Baixa | **Opcional** |
| financeiro | Funcional, sem gate | Completo (`/app/minhas-comissoes`) | CRM, negociações | Baixo | Baixa | **Opcional** |
| relatorios | Funcional, sem gate | Completo (`/app/analytics`) | CRM | Baixo | Baixa | **Opcional** |
| whatsapp | Funcional, universal | Botões de contato | Nenhuma | Nenhum | Nenhuma | **Opcional** (já funciona bem como está) |
| billing | Arquitetura pronta, sem integração | Contratos/estados | Provedor (11-BILLING.md) | Alto para monetização self-service; nulo para vendas assistidas | Alta, mas não bloqueante agora | **Importante para evolução posterior** |
| marketing | Decorativo | Nenhuma | Definição de produto | Nenhum (não promete nada) | Indefinida | **Opcional** |
| ia | Decorativo | Nenhuma | Definição de produto | Nenhum | Indefinida | **Opcional** |
| integracoes | Decorativo | Nenhuma | Definição de produto | Nenhum | Indefinida | **Opcional** |
| portais | Decorativo (schema preparado) | `PortalListing` sem uso | Escolha de portais + protocolo | Nenhum | Indefinida | **Opcional** |

## Correção de bugs técnicos comprovados

Nenhum bug novo foi encontrado nestes módulos nesta fase — a única correção técnica real desta fase (limite de usuários na aceitação) pertence ao núcleo de gestão de usuários, não a um destes módulos.

## Nenhuma interface promete recurso indisponível

Reconfirmado — nenhum botão, formulário ou mensagem associada a estes módulos simula uma operação que não existe.

---

## DECISÃO COMERCIAL 127-B2 — ESCOPO DO LANÇAMENTO

**Proposta objetiva para a primeira versão comercial**:

- **Essenciais** (já prontos, sem ação adicional): CRM, Pipeline (com a segmentação de plano já correta).
- **Incluídos, sem diferenciação por plano** (já prontos, entregam valor hoje): leads, agenda, financeiro, relatórios, whatsapp.
- **Fora da primeira versão** (aguardando decisão/integração): billing self-service (modelo atual é vendas assistidas, funcional sem ele), marketing, ia, integrações, portais (sem definição de produto).

**Decisão necessária do proprietário**: confirmar esta proposta, ou indicar se algum dos "incluídos sem diferenciação" deve ganhar uma restrição de plano antes do lançamento (o que exigiria repetir, para esse módulo, a mesma correção já aplicada ao Pipeline).
