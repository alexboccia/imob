import { prisma } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { buscarIndicadoresFinanceiros } from "@/lib/billing/dashboard-financeiro";
import { mesAtual } from "@/lib/mes-cobranca";

// =======================================================================
// Central de Gestão de Planos (Fase 152) — camada de leitura, só
// agregação, mesmo padrão de organizations-dashboard.ts (Fase 151) e
// billing/dashboard-financeiro.ts (Fase 150). Reaproveita
// buscarIndicadoresFinanceiros pro MRR/ARR/assinaturas ativas GLOBAIS
// (nunca um segundo cálculo) e FILTRO_ORGANIZACAO_REAL pra exclusão de
// Demo — a mesma regra fixa de sempre: organização isDemo=true nunca
// entra em receita real.
//
// "Organizações vinculadas" (operacional, toda organização tem planId
// NOT NULL) é deliberadamente DIFERENTE de "assinaturas comerciais
// ativas" (financeiro, exclui Demo e só conta Subscription.status =
// ACTIVE) — a mesma distinção já estabelecida na Fase 151.1 entre
// indicadores operacionais e financeiros.
// =======================================================================

export type IndicadoresPlanos = {
  totalPlanos: number;
  planosDisponiveis: number;
  planosIndisponiveis: number;
  organizacoesVinculadas: number;
  assinaturasComerciaisAtivas: number;
  mrrCents: number;
  arrCents: number;
  planoComMaisOrganizacoes: { nome: string; total: number } | null;
  planoComMaiorReceita: { nome: string; mrrCents: number } | null;
  organizacoesEmAvaliacao: number;
};

export async function buscarIndicadoresPlanos(): Promise<IndicadoresPlanos> {
  const [
    totalPlanos,
    planosDisponiveis,
    organizacoesVinculadas,
    organizacoesEmAvaliacao,
    indicadoresFinanceiros,
    porPlano,
  ] = await Promise.all([
    prisma.plan.count(),
    prisma.plan.count({ where: { active: true } }),
    prisma.organization.count(),
    // "Em avaliação" é sobre o PLANO atual da organização (trial em
    // andamento), não sobre histórico — mesma leitura usada em
    // organizations/[id]/page.tsx (diasRestantesTrial).
    prisma.organization.count({ where: { active: true, plan: { isTrial: true } } }),
    buscarIndicadoresFinanceiros(mesAtual()),
    buscarOrganizacoesEAssinaturasPorPlano(),
  ]);

  let planoComMaisOrganizacoes: IndicadoresPlanos["planoComMaisOrganizacoes"] = null;
  let planoComMaiorReceita: IndicadoresPlanos["planoComMaiorReceita"] = null;
  for (const p of porPlano) {
    if (!planoComMaisOrganizacoes || p.organizacoesCount > planoComMaisOrganizacoes.total) {
      planoComMaisOrganizacoes = { nome: p.nome, total: p.organizacoesCount };
    }
    if (!planoComMaiorReceita || p.mrrCents > planoComMaiorReceita.mrrCents) {
      planoComMaiorReceita = { nome: p.nome, mrrCents: p.mrrCents };
    }
  }
  // Nunca aponta um "campeão" com zero — estado vazio é mais honesto
  // que destacar um plano que não tem nenhuma organização/receita.
  if (planoComMaisOrganizacoes && planoComMaisOrganizacoes.total === 0) planoComMaisOrganizacoes = null;
  if (planoComMaiorReceita && planoComMaiorReceita.mrrCents === 0) planoComMaiorReceita = null;

  return {
    totalPlanos,
    planosDisponiveis,
    planosIndisponiveis: totalPlanos - planosDisponiveis,
    organizacoesVinculadas,
    assinaturasComerciaisAtivas: indicadoresFinanceiros.assinaturasAtivas,
    mrrCents: indicadoresFinanceiros.mrrCents,
    arrCents: indicadoresFinanceiros.arrCents,
    planoComMaisOrganizacoes,
    planoComMaiorReceita,
    organizacoesEmAvaliacao,
  };
}

export type PlanoComMetricas = {
  id: string;
  nome: string;
  organizacoesCount: number;
  assinaturasComerciaisCount: number;
  mrrCents: number;
};

// Quebra por planId (não por nome — nomes podem colidir entre planos
// distintos; id é a chave real). Uma única consulta, sem N+1 por plano.
async function buscarOrganizacoesEAssinaturasPorPlano(): Promise<(PlanoComMetricas & { nome: string })[]> {
  const planos = await prisma.plan.findMany({ select: { id: true, name: true, priceMonthlyCents: true } });
  const organizacoes = await prisma.organization.findMany({
    select: {
      planId: true,
      isDemo: true,
      active: true,
      priceMonthlyCentsOverride: true,
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
    },
  });

  const porPlanoId = new Map<string, { organizacoesCount: number; assinaturasComerciaisCount: number; mrrCents: number }>();
  for (const plano of planos) {
    porPlanoId.set(plano.id, { organizacoesCount: 0, assinaturasComerciaisCount: 0, mrrCents: 0 });
  }

  for (const org of organizacoes) {
    const acumulado = porPlanoId.get(org.planId);
    if (!acumulado) continue; // defensivo — planId sempre existe de verdade (FK NOT NULL)
    acumulado.organizacoesCount += 1;

    const ehReal = !org.isDemo && org.active;
    const ehAssinaturaAtivaComercial = ehReal && org.subscriptions[0]?.status === "ACTIVE";
    if (ehAssinaturaAtivaComercial) {
      acumulado.assinaturasComerciaisCount += 1;
      const plano = planos.find((p) => p.id === org.planId);
      const valor = precoEfetivoCents(org.priceMonthlyCentsOverride, plano?.priceMonthlyCents ?? null) ?? 0;
      acumulado.mrrCents += valor;
    }
  }

  return planos.map((plano) => ({
    id: plano.id,
    nome: plano.name,
    ...(porPlanoId.get(plano.id) ?? { organizacoesCount: 0, assinaturasComerciaisCount: 0, mrrCents: 0 }),
  }));
}

export async function buscarPlanosComMetricas(): Promise<PlanoComMetricas[]> {
  return buscarOrganizacoesEAssinaturasPorPlano();
}

export type DistribuicaoOrganizacoesPorPlano = { planoNome: string; total: number };

export async function buscarDistribuicaoOrganizacoesPorPlano(): Promise<DistribuicaoOrganizacoesPorPlano[]> {
  const grupos = await prisma.organization.groupBy({ by: ["planId"], _count: { _all: true } });
  const planos = await prisma.plan.findMany({ select: { id: true, name: true } });
  const nomePorId = new Map(planos.map((p) => [p.id, p.name]));
  return grupos
    .map((g) => ({ planoNome: nomePorId.get(g.planId) ?? "—", total: g._count._all }))
    .sort((a, b) => b.total - a.total);
}
