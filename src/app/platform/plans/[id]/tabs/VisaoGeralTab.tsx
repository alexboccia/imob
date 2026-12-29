import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { reaisDeCentavos } from "@/lib/plan-schema";
import type { PlanoComMetricas } from "@/lib/platform/plans-dashboard";

type Plano = {
  id: string;
  name: string;
  description: string | null;
  priceMonthlyCents: number | null;
  isTrial: boolean;
  trialDays: number | null;
  active: boolean;
  planLimits: { feature: string; limit: number | null }[];
};

// Fase 152.3 — Visão geral: identidade, status, principais limites e
// atalhos pras demais abas, mesmo padrão de VisaoGeralTab de
// Organizations (Fase 151.2).
export function VisaoGeralTab({ plano, metricas }: { plano: Plano; metricas: PlanoComMetricas | undefined }) {
  const limite = (feature: string) => plano.planLimits.find((l) => l.feature === feature)?.limit ?? null;

  return (
    <div className="space-y-4">
      <Card>
        <CardContent className="space-y-3 py-4">
          <div className="flex items-center gap-2">
            {plano.active ? (
              <Badge className="bg-green-600 text-white">Disponível para contratação</Badge>
            ) : (
              <Badge variant="secondary">Indisponível para novas contratações</Badge>
            )}
            {plano.isTrial && <Badge variant="outline">Avaliação de {plano.trialDays ?? "—"} dias</Badge>}
          </div>
          {plano.description && <p className="text-sm text-muted-foreground">{plano.description}</p>}
          <p className="text-lg font-semibold">
            {plano.priceMonthlyCents != null ? `R$ ${reaisDeCentavos(plano.priceMonthlyCents)}/mês` : "Sem preço definido"}
          </p>
          {!plano.active && (metricas?.organizacoesCount ?? 0) > 0 && (
            <p className="text-xs text-amber-600">
              Plano indisponível para novas contratações, mas ainda tem {metricas?.organizacoesCount} organização
              {metricas?.organizacoesCount === 1 ? "" : "s"} vinculada{metricas?.organizacoesCount === 1 ? "" : "s"} —
              desativar não cancela assinaturas existentes.
            </p>
          )}
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href={`/platform/plans/${plano.id}?tab=organizacoes`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Organizações vinculadas</p>
              <p className="text-lg font-semibold">{metricas?.organizacoesCount ?? 0}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/plans/${plano.id}?tab=desempenho`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Assinaturas comerciais ativas</p>
              <p className="text-lg font-semibold">{metricas?.assinaturasComerciaisCount ?? 0}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/plans/${plano.id}?tab=desempenho`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">MRR deste plano</p>
              <p className="text-lg font-semibold">R$ {reaisDeCentavos(metricas?.mrrCents ?? 0)}</p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/plans/${plano.id}?tab=limites`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Imóveis / Usuários</p>
              <p className="text-lg font-semibold">
                {limite("PROPERTIES") ?? "∞"} / {limite("USERS") ?? "∞"}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
