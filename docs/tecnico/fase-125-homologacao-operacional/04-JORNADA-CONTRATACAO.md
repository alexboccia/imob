# 04 — Jornada de contratação

Visitante → Plano → Cadastro → Organização → Administrador → Primeiro acesso → Assinatura.

| Etapa | Estado |
|---|---|
| Visitante | Funcional — `/sistema-imobiliario`, sem preços expostos |
| Plano | **Inexistente no self-service** — `/cadastro` sempre atribui STARTER, sem escolha |
| Cadastro | Funcional — `/cadastro` + confirmação por e-mail |
| Organização | Funcional — `bootstrapOrganizacao()` |
| Administrador | Funcional — papel OWNER sempre derivado no servidor |
| Primeiro acesso | Funcional — sem senha temporária em texto claro |
| Assinatura | **Parcial** — `/app/assinatura` é só informativa |

## Dependências do billing

A etapa "Assinatura" (contratação de plano pago self-service) depende inteiramente da arquitetura de billing (`05-BILLING-DECISOES.md`), que está preparada mas não integrada. Sem essa integração, a jornada termina em "vendas assistidas" — o plano é sempre atribuído manualmente pelo Super Admin para contas não-self-service.

## Riscos de segurança

Nenhum novo. Reconfirmado (`10-SEGURANCA.md`): `/cadastro` tem rate limiting por IP/e-mail, prova de posse de e-mail antes de ativar o vínculo, papel OWNER sempre do servidor.

## Possíveis bloqueios de lançamento

**Nenhum bloqueio técnico.** O bloqueio é de modelo de negócio: se a meta de curto prazo for autoatendimento pago, falta a integração de billing. Se a meta for vendas assistidas (modelo atual), não há bloqueio.

## Nenhuma simulação executada

Confirmado: nenhum pagamento foi simulado, nenhuma assinatura real foi ativada, nenhuma regra de trial foi inventada ou alterada (STARTER permanece com 14 dias fixos, valor já existente antes desta fase).
