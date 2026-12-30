import { prisma } from "@/lib/prisma";
import { limiteEfetivoDoCatalogo } from "@/lib/entitlements";
import { calcularPercentualUtilizacao, corUtilizacao } from "@/lib/platform/utilizacao-plano";
import { ordenarPlanos } from "@/lib/platform/planos-ordem";

// =======================================================================
// Fase 152.5 — Integra a Central de Planos à Central de Organizações
// (brief, seção 10: "Monitoramento de utilização"). Reaproveita
// integralmente a lógica de limiares da Fase 151.3
// (calcularPercentualUtilizacao/corUtilizacao) — nenhum segundo cálculo
// de "perto do limite" criado aqui.
//
// Uma única consulta batched (Organization.findMany com _count e
// relações aninhadas) para TODAS as organizações reais — nunca uma
// consulta por organização, nunca uma varredura de storage/R2 (não
// existe métrica de storage, mesma conclusão da Fase 151.3).
// =======================================================================

export type OrganizacaoMonitorada = {
  id: string;
  name: string;
  planId: string;
  planName: string;
  planCode: string;
  percentualProperties: number | null;
  percentualUsers: number | null;
  corMaisCritica: ReturnType<typeof corUtilizacao> | null;
  temProximoPlano: boolean;
};

export type MonitoramentoUtilizacao = {
  organizacoesPertoDoLimite: OrganizacaoMonitorada[]; // amarelo (70-<90%)
  organizacoesQuaseNoLimite: OrganizacaoMonitorada[]; // laranja (90-<100%)
  organizacoesNoLimiteOuAcima: OrganizacaoMonitorada[]; // vermelho (>=100%)
  oportunidadesDeUpgrade: OrganizacaoMonitorada[]; // laranja/vermelho num plano que NÃO é o de maior nível
  recursoMaisUtilizadoPlataforma: "PROPERTIES" | "USERS" | null;
  mediaPercentualProperties: number | null;
  mediaPercentualUsers: number | null;
};

export async function buscarMonitoramentoUtilizacao(): Promise<MonitoramentoUtilizacao> {
  const planosBrutos = await prisma.plan.findMany({ select: { id: true, code: true, planLimits: true } });
  const planosOrdenados = ordenarPlanos(planosBrutos);
  const planoDeMaiorNivelId = planosOrdenados[planosOrdenados.length - 1]?.id ?? null;
  const limitesPorPlano = new Map(planosBrutos.map((p) => [p.id, p.planLimits]));

  const organizacoes = await prisma.organization.findMany({
    where: { isDemo: false, active: true },
    select: {
      id: true,
      name: true,
      planId: true,
      plan: { select: { name: true, code: true } },
      limitOverrides: true,
      _count: { select: { members: true, properties: true } },
    },
  });

  const porOrganizacao: OrganizacaoMonitorada[] = [];
  const percentuaisProperties: number[] = [];
  const percentuaisUsers: number[] = [];

  for (const org of organizacoes) {
    const planLimits = limitesPorPlano.get(org.planId) ?? [];
    const limiteProperties = limiteEfetivoDoCatalogo(org.limitOverrides, planLimits, "PROPERTIES");
    const limiteUsers = limiteEfetivoDoCatalogo(org.limitOverrides, planLimits, "USERS");
    const percentualProperties = calcularPercentualUtilizacao(org._count.properties, limiteProperties);
    const percentualUsers = calcularPercentualUtilizacao(org._count.members, limiteUsers);

    if (percentualProperties !== null) percentuaisProperties.push(percentualProperties);
    if (percentualUsers !== null) percentuaisUsers.push(percentualUsers);

    const maiorPercentual = [percentualProperties, percentualUsers].filter((p): p is number => p !== null);
    const percentualMaisCritico = maiorPercentual.length > 0 ? Math.max(...maiorPercentual) : null;

    porOrganizacao.push({
      id: org.id,
      name: org.name,
      planId: org.planId,
      planName: org.plan.name,
      planCode: org.plan.code,
      percentualProperties,
      percentualUsers,
      corMaisCritica: percentualMaisCritico !== null ? corUtilizacao(percentualMaisCritico) : null,
      temProximoPlano: org.planId !== planoDeMaiorNivelId,
    });
  }

  const organizacoesPertoDoLimite = porOrganizacao.filter((o) => o.corMaisCritica === "amarelo");
  const organizacoesQuaseNoLimite = porOrganizacao.filter((o) => o.corMaisCritica === "laranja");
  const organizacoesNoLimiteOuAcima = porOrganizacao.filter((o) => o.corMaisCritica === "vermelho");
  const oportunidadesDeUpgrade = porOrganizacao.filter(
    (o) => (o.corMaisCritica === "laranja" || o.corMaisCritica === "vermelho") && o.temProximoPlano
  );

  const media = (valores: number[]) => (valores.length === 0 ? null : valores.reduce((a, b) => a + b, 0) / valores.length);
  const mediaPercentualProperties = media(percentuaisProperties);
  const mediaPercentualUsers = media(percentuaisUsers);

  let recursoMaisUtilizadoPlataforma: MonitoramentoUtilizacao["recursoMaisUtilizadoPlataforma"] = null;
  if (mediaPercentualProperties !== null || mediaPercentualUsers !== null) {
    recursoMaisUtilizadoPlataforma =
      (mediaPercentualProperties ?? -1) >= (mediaPercentualUsers ?? -1) ? "PROPERTIES" : "USERS";
  }

  return {
    organizacoesPertoDoLimite,
    organizacoesQuaseNoLimite,
    organizacoesNoLimiteOuAcima,
    oportunidadesDeUpgrade,
    recursoMaisUtilizadoPlataforma,
    mediaPercentualProperties,
    mediaPercentualUsers,
  };
}
