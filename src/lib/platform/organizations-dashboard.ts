import { prisma, prismaPlatform } from "@/lib/prisma";
import { intervaloDoMes, mesAtual } from "@/lib/mes-cobranca";

// =======================================================================
// Central de Gestão de Organizações (Fase 151.1) — camada de leitura,
// só agregação, mesmo padrão de src/lib/billing/dashboard-financeiro.ts.
// =======================================================================
// REGRA FIXA (briefing Fase 151, seção 4): organizações isDemo=true
// NUNCA entram nos indicadores comerciais/financeiros — todo indicador
// que mistura "comercial" no nome aplica isDemo:false explicitamente.
// Indicadores puramente operacionais (total, ativas, suspensas, usuários,
// imóveis) contam TODAS as organizações, Demo incluída, porque descrevem
// a base técnica real rodando na plataforma, não a receita.

export type IndicadoresOrganizacoes = {
  totalOrganizacoes: number;
  organizacoesAtivas: number;
  organizacoesSuspensas: number;
  organizacoesDemo: number;
  organizacoesComerciais: number;
  clientesComAssinaturaAtiva: number;
  novasOrganizacoesMes: number;
  totalUsuarios: number;
  totalImoveis: number;
  dominiosAtivos: number;
  organizacoesComPendencias: number;
};

export async function buscarIndicadoresOrganizacoes(): Promise<IndicadoresOrganizacoes> {
  const { inicio: inicioMes, fim: fimMes } = intervaloDoMes(mesAtual());

  const [
    totalOrganizacoes,
    organizacoesAtivas,
    organizacoesDemo,
    novasOrganizacoesMes,
    totalUsuarios,
    totalImoveis,
    dominiosAtivos,
    assinaturasAtivas,
    organizacoesComDominioPendente,
  ] = await Promise.all([
    prisma.organization.count(),
    prisma.organization.count({ where: { active: true } }),
    prisma.organization.count({ where: { isDemo: true } }),
    prisma.organization.count({ where: { createdAt: { gte: inicioMes, lt: fimMes } } }),
    // User não é por-organização (login único), mas OrganizationMember é —
    // "usuários cadastrados" aqui conta vínculos (membros), igual à coluna
    // já existente na listagem (_count.members).
    //
    // OrganizationMember/Property são tenant-scoped (ver cabeçalho) — a
    // extensão de prisma.ts bloqueia count() sem organizationId fora de
    // withOrganization(), por isso prismaPlatform aqui (mesma correção já
    // aplicada em billing/dashboard-financeiro.ts na Fase 150.1).
    prismaPlatform.organizationMember.count(),
    prismaPlatform.property.count(),
    prisma.organizationDomain.count({ where: { status: "ACTIVE" } }),
    prismaPlatform.subscription.count({ where: { status: "ACTIVE", organization: { isDemo: false } } }),
    prisma.organizationDomain.count({ where: { status: "PENDING" } }),
  ]);

  return {
    totalOrganizacoes,
    organizacoesAtivas,
    organizacoesSuspensas: totalOrganizacoes - organizacoesAtivas,
    organizacoesDemo,
    organizacoesComerciais: totalOrganizacoes - organizacoesDemo,
    clientesComAssinaturaAtiva: assinaturasAtivas,
    novasOrganizacoesMes,
    totalUsuarios,
    totalImoveis,
    dominiosAtivos,
    // Pendência simplificada nesta subfase: domínio cadastrado mas ainda
    // PENDING (nunca validado). Fases futuras (151.2/151.4) podem somar
    // outras causas (sem assinatura, sem admin, onboarding incompleto)
    // ao checklist de implantação dedicado.
    organizacoesComPendencias: organizacoesComDominioPendente,
  };
}

export type DistribuicaoPorPlano = { planName: string; total: number };

export async function buscarDistribuicaoPorPlano(): Promise<DistribuicaoPorPlano[]> {
  const grupos = await prisma.organization.groupBy({
    by: ["planId"],
    _count: { _all: true },
  });
  const planos = await prisma.plan.findMany({ select: { id: true, name: true } });
  const nomePorId = new Map(planos.map((p) => [p.id, p.name]));
  return grupos
    .map((g) => ({ planName: nomePorId.get(g.planId) ?? "—", total: g._count._all }))
    .sort((a, b) => b.total - a.total);
}

export type DistribuicaoStatusOperacional = { status: "Ativa" | "Suspensa"; total: number };

export async function buscarDistribuicaoStatusOperacional(): Promise<DistribuicaoStatusOperacional[]> {
  const [ativas, suspensas] = await Promise.all([
    prisma.organization.count({ where: { active: true } }),
    prisma.organization.count({ where: { active: false } }),
  ]);
  return [
    { status: "Ativa", total: ativas },
    { status: "Suspensa", total: suspensas },
  ];
}

export type DistribuicaoDemoComercial = { tipo: "Comercial" | "Demo"; total: number };

export async function buscarDistribuicaoDemoComercial(): Promise<DistribuicaoDemoComercial[]> {
  const [comercial, demo] = await Promise.all([
    prisma.organization.count({ where: { isDemo: false } }),
    prisma.organization.count({ where: { isDemo: true } }),
  ]);
  return [
    { tipo: "Comercial", total: comercial },
    { tipo: "Demo", total: demo },
  ];
}

export type PontoCrescimentoOrganizacoes = { mes: string; novasOrganizacoes: number; totalAcumulado: number };

// Crescimento da base — só meses com histórico real (createdAt existe
// desde sempre), nunca inventado. quantidadeMeses limita o passado
// analisado, nunca projeta futuro.
export async function buscarCrescimentoOrganizacoes(
  quantidadeMeses: 6 | 12
): Promise<PontoCrescimentoOrganizacoes[]> {
  const hoje = new Date();
  const pontos: PontoCrescimentoOrganizacoes[] = [];
  let mesCursor = `${hoje.getUTCFullYear()}-${String(hoje.getUTCMonth() + 1).padStart(2, "0")}`;
  const janelas: { mes: string; inicio: Date; fim: Date }[] = [];
  for (let i = 0; i < quantidadeMeses; i++) {
    const { inicio, fim } = intervaloDoMes(mesCursor);
    janelas.unshift({ mes: mesCursor, inicio, fim });
    const [ano, mes] = mesCursor.split("-").map(Number);
    const anterior = new Date(Date.UTC(ano, mes - 2, 1));
    mesCursor = `${anterior.getUTCFullYear()}-${String(anterior.getUTCMonth() + 1).padStart(2, "0")}`;
  }

  const totalAnteriorAJanela = await prisma.organization.count({
    where: { createdAt: { lt: janelas[0].inicio } },
  });

  let acumulado = totalAnteriorAJanela;
  for (const janela of janelas) {
    const novas = await prisma.organization.count({
      where: { createdAt: { gte: janela.inicio, lt: janela.fim } },
    });
    acumulado += novas;
    pontos.push({ mes: janela.mes, novasOrganizacoes: novas, totalAcumulado: acumulado });
  }
  return pontos;
}
