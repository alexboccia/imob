import Link from "next/link";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { buscarIndicadoresPlanos, buscarPlanosComMetricas } from "@/lib/platform/plans-dashboard";
import { IndicadoresPlanos } from "./IndicadoresPlanos";

// Fase P.9: ordem comercial explícita — nunca ordem incidental do banco
// (nome/code alfabético colocaria PREMIUM antes de PRO/STARTER). Um
// código fora desta lista (nunca deveria acontecer, mas defensivo) vai
// pro fim, ordenado por code entre si.
const ORDEM_PLANOS = ["STARTER", "BASICO", "PRO", "PREMIUM"];

function ordenarPlanos<T extends { code: string }>(planos: readonly T[]): T[] {
  return [...planos].sort((a, b) => {
    const posA = ORDEM_PLANOS.indexOf(a.code);
    const posB = ORDEM_PLANOS.indexOf(b.code);
    if (posA === -1 && posB === -1) return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
    if (posA === -1) return 1;
    if (posB === -1) return -1;
    return posA - posB;
  });
}

// Fase 152.1 — acento de cor por plano (só visual, nenhuma regra de
// negócio depende disso) na mesma ordem comercial de ORDEM_PLANOS.
const ACENTO_POR_POSICAO = ["border-l-slate-400", "border-l-blue-500", "border-l-purple-500", "border-l-amber-500"];

export default async function PlatformPlansPage() {
  await requirePlatformOperator();

  // _count batched (1 query, sem N+1) — mesmo padrão já usado antes da
  // P.9, agora também trazendo planLimits pra exibir os 4 limites no
  // card. buscarIndicadoresPlanos/buscarPlanosComMetricas (Fase 152.1)
  // rodam em paralelo — cada uma já é internamente batched, sem N+1.
  const [planosBrutos, indicadores, metricasPorPlano] = await Promise.all([
    prisma.plan.findMany({
      include: { _count: { select: { organizations: true } }, planLimits: true },
    }),
    buscarIndicadoresPlanos(),
    buscarPlanosComMetricas(),
  ]);
  const planos = ordenarPlanos(planosBrutos);
  const metricasPorId = new Map(metricasPorPlano.map((m) => [m.id, m]));

  const limite = (planLimits: { feature: string; limit: number | null }[], feature: string) =>
    planLimits.find((l) => l.feature === feature)?.limit;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Planos</h1>
        <Link href="/platform/plans/nova" className={cn(buttonVariants({ size: "sm" }))}>
          Criar plano
        </Link>
      </div>

      <IndicadoresPlanos dados={indicadores} />

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {planos.map((plano, posicao) => {
          const metricas = metricasPorId.get(plano.id);
          return (
            <Card
              key={plano.id}
              className={cn(
                "hover:border-slate-400 transition-colors border-l-4",
                ACENTO_POR_POSICAO[posicao] ?? "border-l-slate-300"
              )}
            >
              <CardContent className="pt-6 space-y-2">
                <div className="flex items-center justify-between">
                  <Link href={`/platform/plans/${plano.id}`} className="font-semibold hover:underline">
                    {plano.name}
                  </Link>
                  {plano.active ? (
                    <Badge className="bg-green-600 text-white" title="Disponível para novas contratações">
                      Disponível
                    </Badge>
                  ) : (
                    <Badge variant="secondary" title="Não disponível para novas contratações">
                      Indisponível
                    </Badge>
                  )}
                </div>
                {plano.description && (
                  <p className="text-xs text-muted-foreground">{plano.description}</p>
                )}
                <p className="text-sm text-muted-foreground">
                  {plano.priceMonthlyCents != null
                    ? `R$ ${reaisDeCentavos(plano.priceMonthlyCents)}/mês`
                    : "Sem preço definido"}
                  {plano.isTrial && plano.trialDays != null && ` · avaliação de ${plano.trialDays} dias`}
                </p>
                <div className="text-xs text-muted-foreground space-y-0.5">
                  <p>Imóveis ativos: {limite(plano.planLimits, "PROPERTIES") ?? "ilimitado"}</p>
                  <p>Fotos por imóvel: {limite(plano.planLimits, "PHOTOS_PER_PROPERTY") ?? "ilimitado"}</p>
                  <p>Usuários: {limite(plano.planLimits, "USERS") ?? "ilimitado"}</p>
                  <p>Clientes CRM: {limite(plano.planLimits, "CRM_CLIENTS") ?? "ilimitado"}</p>
                </div>
                <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 text-sm text-muted-foreground pt-1 border-t">
                  <span title="Toda organização com este plano, inclusive Demo e suspensas">
                    {plano._count.organizations} organização{plano._count.organizations === 1 ? "" : "s"}
                  </span>
                  <span title="Organizações reais (não Demo, ativas) com assinatura ACTIVE neste plano">
                    {metricas?.assinaturasComerciaisCount ?? 0} assinatura
                    {(metricas?.assinaturasComerciaisCount ?? 0) === 1 ? "" : "s"} comercial
                    {(metricas?.assinaturasComerciaisCount ?? 0) === 1 ? "" : "is"}
                  </span>
                  <span className="font-medium text-foreground" title="MRR deste plano (exclui organizações Demo)">
                    R$ {reaisDeCentavos(metricas?.mrrCents ?? 0)}/mês
                  </span>
                </div>
                <Link
                  href={`/platform/plans/${plano.id}/editar`}
                  className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-1")}
                >
                  Editar plano
                </Link>
              </CardContent>
            </Card>
          );
        })}
      </div>
    </div>
  );
}
