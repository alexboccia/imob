// Fase 122-B (AUD-121-017) — arquitetura técnica para cobrança
// recorrente, SEM contratar ou integrar nenhum provedor.
//
// A auditoria da Fase 121 confirmou que o produto hoje não tem nenhuma
// integração de pagamento: Subscription/Invoice/Payment/BillingEvent
// existem no schema só para trial e troca manual de plano pelo Super
// Admin (ver docs/tecnico/auditorias/fase-121-prontidao-lancamento/
// 10-ONBOARDING.md). O briefing da Fase 122 pede a PREPARAÇÃO da
// arquitetura — contrato interno desacoplado de provedor — nunca a
// integração real, nunca processamento de pagamento, nunca suspensão
// automática por inadimplência sem regra comercial aprovada.
//
// O QUE ESTE ARQUIVO É:
//   - um contrato (BillingProvider) que qualquer integração futura
//     (Stripe, Pagar.me, Iugu, o que for aprovado) implementaria, sem
//     que o resto do produto precise saber qual provedor está por trás;
//   - a tabela de transições LEGÍTIMAS de SubscriptionStatus — que
//     mudanças de estado fazem sentido, não QUANDO elas devem acontecer
//     (isso é regra comercial, não arquitetura, e não foi aprovada);
//   - um provedor "não configurado" que falha alto de propósito, para
//     que a ausência de integração real seja um erro, nunca um silêncio.
//
// O QUE ESTE ARQUIVO NÃO É E NÃO FAZ:
//   - não importa nenhum SDK de pagamento;
//   - não é chamado por nenhuma Server Action hoje (zero call sites —
//     confirme com `grep -rn "billing/provider" src/app` se precisar);
//   - não decide prazo de carência, não ativa suspensão por
//     inadimplência, não define política de cancelamento.

import type { SubscriptionStatus } from "@/generated/prisma/client";

// -----------------------------------------------------------------------
// Eventos de ciclo de vida que uma integração real precisaria notificar
// ao produto — típicos de qualquer provedor de cobrança recorrente
// (Stripe, Pagar.me, Iugu...), nomeados de forma neutra ao provedor.
// -----------------------------------------------------------------------
export type EventoCicloVidaAssinatura =
  | "TRIAL_INICIADO"
  | "PAGAMENTO_CONFIRMADO"
  | "PAGAMENTO_FALHOU"
  | "UPGRADE_SOLICITADO"
  | "DOWNGRADE_SOLICITADO"
  | "CANCELAMENTO_SOLICITADO"
  | "CANCELAMENTO_EFETIVADO"
  | "REATIVACAO_SOLICITADA";

// -----------------------------------------------------------------------
// Tabela de transições legítimas de SubscriptionStatus — cada entrada
// responde "faz sentido ir de A pra B por causa deste evento?", nunca
// "quando isso deve acontecer". Pura, sem I/O, sem relógio: nenhuma
// regra de prazo (carência, grace period) é modelada aqui porque
// nenhuma foi aprovada comercialmente.
// -----------------------------------------------------------------------
const TRANSICOES_LEGITIMAS: Record<SubscriptionStatus, Partial<Record<EventoCicloVidaAssinatura, SubscriptionStatus>>> = {
  TRIALING: {
    PAGAMENTO_CONFIRMADO: "ACTIVE",
    PAGAMENTO_FALHOU: "PAST_DUE",
    CANCELAMENTO_SOLICITADO: "CANCELED",
  },
  ACTIVE: {
    PAGAMENTO_FALHOU: "PAST_DUE",
    CANCELAMENTO_SOLICITADO: "CANCELED",
    UPGRADE_SOLICITADO: "ACTIVE",
    DOWNGRADE_SOLICITADO: "ACTIVE",
  },
  PAST_DUE: {
    PAGAMENTO_CONFIRMADO: "ACTIVE",
    CANCELAMENTO_EFETIVADO: "CANCELED",
  },
  CANCELED: {
    REATIVACAO_SOLICITADA: "ACTIVE",
  },
};

// Retorna o próximo estado se a transição for legítima, ou `null` se o
// evento não faz sentido no estado atual (ex.: "PAGAMENTO_CONFIRMADO" em
// cima de uma assinatura já CANCELED) — nunca lança, porque isto é
// consultado antes de decidir o que fazer, não depois.
export function proximoEstadoAssinatura(
  atual: SubscriptionStatus,
  evento: EventoCicloVidaAssinatura
): SubscriptionStatus | null {
  return TRANSICOES_LEGITIMAS[atual]?.[evento] ?? null;
}

// -----------------------------------------------------------------------
// Contrato que uma integração real implementaria. Cada método recebe só
// identificadores internos (organizationId, subscriptionId) — nunca
// vaza tipo de provedor para quem chama, pelo mesmo motivo que
// prismaPlatform nunca vaza pra fora de src/app/platform/**: o resto do
// produto não deveria saber, nem precisar saber, qual provedor está
// configurado.
// -----------------------------------------------------------------------
export interface BillingProvider {
  // Idempotência: toda chamada que cria algo no provedor externo recebe
  // uma chave determinística (nunca gerada aleatoriamente a cada
  // tentativa) — uma integração real reusaria BillingEvent como registro
  // de auditoria/dedupe, no mesmo espírito do idempotencyKey já usado em
  // PlatformStorageCleanupTask (Fase 120-D).
  criarAssinatura(organizationId: string, planId: string, idempotencyKey: string): Promise<{ externalId: string }>;
  cancelarAssinatura(subscriptionId: string, idempotencyKey: string): Promise<void>;
  // Webhook de entrada — a assinatura aceita qualquer payload (o formato
  // real depende do provedor escolhido) e devolve só o que o produto
  // precisa decidir: qual evento de ciclo de vida ocorreu, pra qual
  // organização/assinatura, e uma chave de idempotência pra nunca
  // processar o mesmo webhook duas vezes (todo provedor real reenvia
  // webhooks).
  interpretarWebhook(payload: unknown): {
    evento: EventoCicloVidaAssinatura;
    organizationId: string;
    subscriptionId: string;
    idempotencyKey: string;
  } | null;
}

// Nenhum provedor está configurado — e isso precisa ser um erro alto,
// nunca um retorno vazio que mascare a ausência. Qualquer código futuro
// que tentar usar isto antes de uma integração real ser aprovada e
// implementada recebe uma falha explícita, não um comportamento
// simulado.
export class ProvedorDeCobrancaNaoConfigurado implements BillingProvider {
  private falhar(): never {
    throw new Error(
      "Nenhum provedor de cobrança está configurado. A Fase 122 preparou apenas a " +
        "arquitetura (contrato BillingProvider); a integração real com um provedor " +
        "aguarda aprovação comercial explícita — ver AUD-121-017."
    );
  }

  /* eslint-disable @typescript-eslint/no-unused-vars */
  async criarAssinatura(
    _organizationId: string,
    _planId: string,
    _idempotencyKey: string
  ): Promise<{ externalId: string }> {
    this.falhar();
  }
  /* eslint-enable @typescript-eslint/no-unused-vars */

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  async cancelarAssinatura(_subscriptionId: string, _idempotencyKey: string): Promise<void> {
    this.falhar();
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interpretarWebhook(_payload: unknown): null {
    this.falhar();
  }
}
