import { prisma, prismaPlatform } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { intervaloDoMes } from "@/lib/mes-cobranca";

// =======================================================================
// Ficha individual do plano (Fase 152.3) — camada de leitura, só
// agregação, mesmo padrão de plans-dashboard.ts/organizations-dashboard.ts.
// Nenhuma regra de negócio nova: reaproveita precoEfetivoCents
// (entitlements.ts) e a mesma leitura de PlatformAuditLog já usada na
// Fase 151.2 (AuditoriaTab de Organizations).
// =======================================================================

export type OrganizacaoDoPlano = {
  id: string;
  name: string;
  active: boolean;
  isDemo: boolean;
  subscriptionStatus: string | null;
  valorContratadoCents: number | null;
  temOverridePreco: boolean;
  membersCount: number;
  propertiesCount: number;
  proximaCobrancaISO: string | null;
};

export async function buscarOrganizacoesDoPlano(planId: string): Promise<OrganizacaoDoPlano[]> {
  const organizacoes = await prisma.organization.findMany({
    where: { planId },
    orderBy: { createdAt: "desc" },
    select: {
      id: true,
      name: true,
      active: true,
      isDemo: true,
      priceMonthlyCentsOverride: true,
      _count: { select: { members: true, properties: true } },
      subscriptions: {
        orderBy: { createdAt: "desc" },
        take: 1,
        select: { status: true, currentPeriodEnd: true },
      },
      plan: { select: { priceMonthlyCents: true } },
    },
  });

  return organizacoes.map((org) => ({
    id: org.id,
    name: org.name,
    active: org.active,
    isDemo: org.isDemo,
    subscriptionStatus: org.subscriptions[0]?.status ?? null,
    valorContratadoCents: precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents),
    temOverridePreco: org.priceMonthlyCentsOverride != null,
    membersCount: org._count.members,
    propertiesCount: org._count.properties,
    proximaCobrancaISO: org.subscriptions[0]?.currentPeriodEnd?.toISOString() ?? null,
  }));
}

export type DesempenhoPlano = {
  mrrCents: number;
  arrCents: number;
  assinaturasAtivas: number;
  novasAssinaturasMes: number;
  // Aproximado: BillingEvent de cancelamento não guarda o plano no
  // payload (só statusAnterior) — contado por organizações que estão
  // HOJE neste plano e cuja assinatura mais recente é CANCELED. Uma
  // organização que trocou de plano DEPOIS de cancelar não entra aqui
  // nem no plano antigo nem no novo — limitação documentada, nunca
  // apresentada como exata.
  cancelamentosMesAproximado: number;
};

export async function buscarDesempenhoPlano(planId: string, mes: string): Promise<DesempenhoPlano> {
  const { inicio, fim } = intervaloDoMes(mes);

  const organizacoesDoPlano = await prisma.organization.findMany({
    where: { planId, isDemo: false, active: true },
    select: {
      id: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true, createdAt: true } },
    },
  });

  let mrrCents = 0;
  let assinaturasAtivas = 0;
  let cancelamentosMesAproximado = 0;
  for (const org of organizacoesDoPlano) {
    const statusAtual = org.subscriptions[0]?.status;
    if (statusAtual === "ACTIVE") {
      assinaturasAtivas += 1;
      mrrCents += precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents) ?? 0;
    }
    if (
      statusAtual === "CANCELED" &&
      org.subscriptions[0] &&
      org.subscriptions[0].createdAt >= inicio &&
      org.subscriptions[0].createdAt < fim
    ) {
      cancelamentosMesAproximado += 1;
    }
  }

  // "Novas assinaturas deste plano" — BillingEvent.payload.planId é
  // gravado só em ASSINATURA_INICIADA (ver organizations/[id]/actions.ts,
  // Fase 150). Filtra em memória (volume mensal pequeno, nunca uma
  // varredura de toda a tabela histórica).
  const eventosDoMes = await prismaPlatform.billingEvent.findMany({
    where: { type: "ASSINATURA_INICIADA", createdAt: { gte: inicio, lt: fim } },
    select: { payload: true },
  });
  const novasAssinaturasMes = eventosDoMes.filter(
    (e) => e.payload && typeof e.payload === "object" && (e.payload as Record<string, unknown>).planId === planId
  ).length;

  return {
    mrrCents,
    arrCents: mrrCents * 12,
    assinaturasAtivas,
    novasAssinaturasMes,
    cancelamentosMesAproximado,
  };
}

export type AlteracaoPrecoPlano = {
  createdAt: Date;
  operadorNome: string;
  precoAntesCents: number | null;
  precoDepoisCents: number | null;
};

// Histórico de alterações de preço (brief, seção 152.3 "Preços e
// condições comerciais") — reaproveita PlatformAuditLog.metadata, já
// gravado por atualizarPlano (action PLAN_UPDATED) desde a Fase P.9.
// Nenhuma tabela nova de "versão de preço" foi criada: o registro já
// existia, só nunca tinha sido exibido numa tela própria.
export async function buscarHistoricoPrecoPlano(planId: string): Promise<AlteracaoPrecoPlano[]> {
  const logs = await prisma.platformAuditLog.findMany({
    where: { entity: "Plan", entityId: planId, action: "PLAN_UPDATED" },
    orderBy: { createdAt: "desc" },
    take: 20,
    include: { platformOperator: { select: { name: true } } },
  });

  return logs
    .map((log) => {
      const metadata = (log.metadata ?? {}) as Record<string, unknown>;
      const antes = metadata.priceMonthlyCentsAntes;
      const depois = metadata.priceMonthlyCentsDepois;
      return {
        createdAt: log.createdAt,
        operadorNome: log.platformOperator.name,
        precoAntesCents: typeof antes === "number" ? antes : null,
        precoDepoisCents: typeof depois === "number" ? depois : null,
      };
    })
    .filter((alteracao) => alteracao.precoAntesCents !== alteracao.precoDepoisCents);
}
