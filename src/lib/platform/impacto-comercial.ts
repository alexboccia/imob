import { prisma } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";

// =======================================================================
// Fase 152.4 — Gestão comercial: análise de impacto, ANTES de confirmar
// qualquer alteração de preço ou limite de um plano.
//
// Achado da Fase 152.3 (src/app/platform/plans/[id]/actions.ts,
// atualizarPlano): alterar Plan.priceMonthlyCents/PlanLimit afeta
// IMEDIATAMENTE toda organização vinculada que não tenha
// priceMonthlyCentsOverride/OrganizationLimitOverride — decisão V1 já
// existente, não revista aqui. O que esta fase adiciona é a camada de
// ANÁLISE (nunca escrita) e, nas Server Actions de impacto-actions.ts,
// modalidades que reaproveitam o MESMO mecanismo de override já
// existente desde a Fase P.9 — nenhuma tabela nova de "preço
// congelado": congelar É gravar um override, exatamente como um
// operador já faz manualmente pela aba Financeiro/OverridesForm de uma
// organização.
// =======================================================================

export type OrganizacaoComCondicaoDiferenciada = {
  id: string;
  name: string;
  precoOverrideCents: number | null;
};

export type AnaliseImpactoPreco = {
  organizacoesComAssinaturaAtivaSemOverride: number;
  organizacoesComAssinaturaAtivaComOverride: number;
  mrrAtualCents: number;
  mrrProjetadoCents: number;
  diferencaCents: number;
  organizacoesComCondicaoDiferenciada: OrganizacaoComCondicaoDiferenciada[];
};

// Projeta o MRR do plano SE o preço de catálogo mudasse para
// `novoPrecoCents` agora, preservando (nunca sobrescrevendo) o preço de
// toda organização com override próprio — é exatamente o comportamento
// real de atualizarPlano, só calculado ANTES de aplicar, nunca depois.
export async function calcularImpactoPreco(planId: string, novoPrecoCents: number): Promise<AnaliseImpactoPreco> {
  const [plano, organizacoes] = await Promise.all([
    prisma.plan.findUniqueOrThrow({ where: { id: planId }, select: { priceMonthlyCents: true } }),
    prisma.organization.findMany({
      where: { planId, isDemo: false, active: true },
      select: {
        id: true,
        name: true,
        priceMonthlyCentsOverride: true,
        subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
      },
    }),
  ]);

  let organizacoesComAssinaturaAtivaSemOverride = 0;
  let organizacoesComAssinaturaAtivaComOverride = 0;
  let mrrAtualCents = 0;
  let mrrProjetadoCents = 0;
  const organizacoesComCondicaoDiferenciada: OrganizacaoComCondicaoDiferenciada[] = [];

  for (const org of organizacoes) {
    const ativa = org.subscriptions[0]?.status === "ACTIVE";
    const temOverride = org.priceMonthlyCentsOverride != null;
    if (temOverride) {
      organizacoesComCondicaoDiferenciada.push({ id: org.id, name: org.name, precoOverrideCents: org.priceMonthlyCentsOverride });
    }
    if (!ativa) continue;

    const valorAtual = precoEfetivoCents(org.priceMonthlyCentsOverride, plano.priceMonthlyCents) ?? 0;
    mrrAtualCents += valorAtual;

    if (temOverride) {
      organizacoesComAssinaturaAtivaComOverride += 1;
      mrrProjetadoCents += valorAtual; // override nunca muda sozinho
    } else {
      organizacoesComAssinaturaAtivaSemOverride += 1;
      mrrProjetadoCents += novoPrecoCents;
    }
  }

  return {
    organizacoesComAssinaturaAtivaSemOverride,
    organizacoesComAssinaturaAtivaComOverride,
    mrrAtualCents,
    mrrProjetadoCents,
    diferencaCents: mrrProjetadoCents - mrrAtualCents,
    organizacoesComCondicaoDiferenciada,
  };
}

export type OrganizacaoAcimaDoLimite = { id: string; name: string; uso: number; limiteAtual: number | null };

export type AnaliseImpactoLimite = {
  feature: string;
  organizacoesAcimaDoNovoLimite: OrganizacaoAcimaDoLimite[];
};

const CONTADOR_POR_FEATURE: Record<string, "members" | "properties"> = {
  USERS: "members",
  PROPERTIES: "properties",
};

// Só PROPERTIES/USERS têm uma contagem direta e barata (_count na mesma
// consulta de Organization). CRM_CLIENTS exigiria contar Person por
// organização (tenant-scoped, uma consulta a mais por feature) —férias
// de escopo: as duas features mais comercialmente sensíveis (imóveis e
// usuários, os dois multiplicadores de MRR do catálogo real da Fase
// 152.1) cobrem o caso de uso principal sem introduzir uma segunda
// consulta cara por organização.
export async function calcularImpactoLimite(
  planId: string,
  feature: "PROPERTIES" | "USERS",
  novoLimite: number | null
): Promise<AnaliseImpactoLimite> {
  if (novoLimite === null) {
    // Ilimitado nunca deixa ninguém acima do limite.
    return { feature, organizacoesAcimaDoNovoLimite: [] };
  }

  const organizacoes = await prisma.organization.findMany({
    where: { planId, active: true },
    select: {
      id: true,
      name: true,
      limitOverrides: { where: { feature }, select: { limit: true } },
      _count: { select: { [CONTADOR_POR_FEATURE[feature]]: true } },
    },
  });

  const acima: OrganizacaoAcimaDoLimite[] = [];
  for (const org of organizacoes) {
    // Override próprio pra esta feature (where já filtrou por ela) já
    // protege a organização — reduzir o limite do CATÁLOGO não afeta
    // quem tem exceção autorizada.
    if (org.limitOverrides.length > 0) continue;
    const uso = org._count[CONTADOR_POR_FEATURE[feature]];
    if (uso > novoLimite) {
      acima.push({ id: org.id, name: org.name, uso, limiteAtual: novoLimite });
    }
  }

  return { feature, organizacoesAcimaDoNovoLimite: acima };
}
