import { notFound } from "next/navigation";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import { buscarPlanosComMetricas } from "@/lib/platform/plans-dashboard";
import {
  buscarOrganizacoesDoPlano,
  buscarDesempenhoPlano,
  buscarHistoricoPrecoPlano,
} from "@/lib/platform/plano-detalhe";
import { mesAtual } from "@/lib/mes-cobranca";
import { TabsNav, abaValida } from "./TabsNav";
import { VisaoGeralTab } from "./tabs/VisaoGeralTab";
import { DadosGeraisTab } from "./tabs/DadosGeraisTab";
import { PrecosTab } from "./tabs/PrecosTab";
import { LimitesTab } from "./tabs/LimitesTab";
import { FuncionalidadesTab } from "./tabs/FuncionalidadesTab";
import { OrganizacoesTab } from "./tabs/OrganizacoesTab";
import { DesempenhoTab } from "./tabs/DesempenhoTab";
import { AuditoriaTab } from "./tabs/AuditoriaTab";

// Fase 152.3 — reestrutura a ficha individual do plano em abas,
// preservando 1:1 a edição existente (/editar, EditarPlanoForm) — esta
// página é leitura, nenhuma regra de negócio nova. Mesmo padrão de
// organizations/[id]/page.tsx (Fase 151.2).
export default async function PlatformPlanDetailsPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  await requirePlatformOperator();
  const { id } = await params;
  const { tab } = await searchParams;
  const aba = abaValida(tab);

  const plano = await prisma.plan.findUnique({
    where: { id },
    include: {
      planModules: { include: { module: true }, orderBy: { module: { name: "asc" } } },
      planLimits: { orderBy: { feature: "asc" } },
      _count: { select: { organizations: true } },
    },
  });
  if (!plano) notFound();

  const [metricasPorPlano, organizacoes, desempenho, historicoPreco, auditLogs] = await Promise.all([
    buscarPlanosComMetricas(),
    buscarOrganizacoesDoPlano(id),
    buscarDesempenhoPlano(id, mesAtual()),
    buscarHistoricoPrecoPlano(id),
    prisma.platformAuditLog.findMany({
      where: { entity: "Plan", entityId: id },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: { platformOperator: { select: { name: true } } },
    }),
  ]);
  const metricas = metricasPorPlano.find((m) => m.id === id);

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">{plano.name}</h1>
        <p className="text-sm text-muted-foreground mt-1">
          {plano.code} · criado para {plano._count.organizations} organização
          {plano._count.organizations === 1 ? "" : "s"}
        </p>
      </div>

      <TabsNav planId={plano.id} abaAtual={aba} />

      {aba === "visao-geral" && <VisaoGeralTab plano={plano} metricas={metricas} />}
      {aba === "dados-gerais" && <DadosGeraisTab plano={plano} />}
      {aba === "precos" && (
        <PrecosTab
          plano={plano}
          historico={historicoPreco}
          organizacoes={organizacoes.map((o) => ({ id: o.id, name: o.name }))}
        />
      )}
      {aba === "limites" && <LimitesTab planId={plano.id} planLimits={plano.planLimits} />}
      {aba === "funcionalidades" && <FuncionalidadesTab planModules={plano.planModules} />}
      {aba === "organizacoes" && <OrganizacoesTab organizacoes={organizacoes} />}
      {aba === "desempenho" && <DesempenhoTab dados={desempenho} />}
      {aba === "auditoria" && <AuditoriaTab planId={plano.id} logs={auditLogs} />}
    </div>
  );
}
