import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { ESTADOS_ASSINATURA } from "@/lib/assinatura";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

function formatarData(data: Date | null): string {
  return data ? data.toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";
}

export async function AssinaturasTab() {
  // Organization não é tenant-scoped — consulta direto via `prisma`.
  // Mostra TODAS as organizações (inclusive Demo e suspensas) — esta aba é
  // gestão de assinaturas, não receita; a exclusão de Demo é só nos
  // números financeiros (ver dashboard-financeiro.ts).
  const organizacoes = await prisma.organization.findMany({
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      active: true,
      isDemo: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { name: true, priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Assinaturas por organização</CardTitle>
      </CardHeader>
      <CardContent className="overflow-x-auto">
        <table className="w-full text-sm">
          <thead>
            <tr className="text-left text-muted-foreground border-b">
              <th className="py-2 pr-3 font-medium">Organização</th>
              <th className="py-2 pr-3 font-medium">Plano</th>
              <th className="py-2 pr-3 font-medium">Status</th>
              <th className="py-2 pr-3 font-medium">Valor mensal</th>
              <th className="py-2 pr-3 font-medium">Início</th>
              <th className="py-2 pr-3 font-medium">Próxima cobrança</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {organizacoes.map((org) => {
              const assinatura = org.subscriptions[0] ?? null;
              const valorMensal = precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents);
              return (
                <tr key={org.id}>
                  <td className="py-2 pr-3">
                    <Link href={`/platform/organizations/${org.id}`} className="font-medium hover:underline">
                      {org.name}
                    </Link>
                    {org.isDemo && (
                      <Badge variant="outline" className="ml-2">
                        Demo
                      </Badge>
                    )}
                    {!org.active && (
                      <Badge variant="destructive" className="ml-2">
                        Suspensa
                      </Badge>
                    )}
                  </td>
                  <td className="py-2 pr-3">{org.plan.name}</td>
                  <td className="py-2 pr-3">
                    {assinatura ? (
                      <Badge variant={assinatura.status === "ACTIVE" ? "default" : "secondary"}>
                        {ESTADOS_ASSINATURA[assinatura.status].rotulo}
                      </Badge>
                    ) : (
                      <span className="text-muted-foreground">sem registro</span>
                    )}
                  </td>
                  <td className="py-2 pr-3">{valorMensal != null ? `R$ ${reaisDeCentavos(valorMensal)}` : "—"}</td>
                  <td className="py-2 pr-3">{formatarData(assinatura?.currentPeriodStart ?? null)}</td>
                  <td className="py-2 pr-3">{formatarData(assinatura?.currentPeriodEnd ?? null)}</td>
                </tr>
              );
            })}
            {organizacoes.length === 0 && (
              <tr>
                <td colSpan={6} className="py-4 text-center text-muted-foreground">
                  Nenhuma organização cadastrada.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </CardContent>
    </Card>
  );
}
