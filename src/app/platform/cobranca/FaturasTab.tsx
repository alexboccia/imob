import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { intervaloDoMes } from "@/lib/mes-cobranca";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LancarFaturaForm } from "./LancarFaturaForm";
import { MarcarPagaForm, AnularFaturaForm } from "./FaturaAcoesForm";
import { LancarFaturasEmLoteForm } from "./LancarFaturasEmLoteForm";
import type { InvoiceStatus } from "@/generated/prisma/client";

const LABEL_STATUS_INVOICE: Record<InvoiceStatus, string> = {
  OPEN: "Em aberto",
  PAID: "Paga",
  VOID: "Anulada",
  UNCOLLECTIBLE: "Incobrável",
};

export async function FaturasTab({ mes }: { mes: string }) {
  const { inicio, fim } = intervaloDoMes(mes);

  // Faturas só fazem sentido pra organizações reais (nunca Demo) com
  // assinatura — organizações sem nenhuma Subscription (nunca convertidas)
  // não aparecem aqui, mesma regra de lancarFaturasEmLote.
  const organizacoes = await prisma.organization.findMany({
    where: { isDemo: false, active: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
      invoices: { where: { dueDate: { gte: inicio, lt: fim } }, orderBy: { createdAt: "desc" }, take: 1 },
    },
  });

  const elegiveis = organizacoes.filter((org) => org.subscriptions[0]?.status === "ACTIVE");

  return (
    <div className="space-y-4">
      <LancarFaturasEmLoteForm mes={mes} />
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faturas do mês</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b">
                <th className="py-2 pr-3 font-medium">Organização</th>
                <th className="py-2 pr-3 font-medium">Plano</th>
                <th className="py-2 pr-3 font-medium">Fatura do mês</th>
                <th className="py-2 pr-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {elegiveis.map((org) => {
                const fatura = org.invoices[0] ?? null;
                const valorMensal = precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents);
                return (
                  <tr key={org.id}>
                    <td className="py-2 pr-3">
                      <Link href={`/platform/organizations/${org.id}`} className="font-medium hover:underline">
                        {org.name}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{valorMensal != null ? `R$ ${reaisDeCentavos(valorMensal)}` : "—"}</td>
                    <td className="py-2 pr-3">
                      {fatura ? (
                        <div className="flex items-center gap-2">
                          <Badge variant={fatura.status === "PAID" ? "default" : fatura.status === "VOID" ? "outline" : "secondary"}>
                            {LABEL_STATUS_INVOICE[fatura.status]}
                          </Badge>
                          <span>R$ {reaisDeCentavos(fatura.amountCents)}</span>
                        </div>
                      ) : (
                        <span className="text-muted-foreground">não lançada</span>
                      )}
                    </td>
                    <td className="py-2 pr-3">
                      {!fatura && (
                        <LancarFaturaForm organizationId={org.id} mes={mes} valorSugeridoReais={reaisDeCentavos(valorMensal)} />
                      )}
                      {fatura && fatura.status === "OPEN" && (
                        <div className="flex items-center gap-2">
                          <MarcarPagaForm invoiceId={fatura.id} />
                          <AnularFaturaForm invoiceId={fatura.id} />
                        </div>
                      )}
                    </td>
                  </tr>
                );
              })}
              {elegiveis.length === 0 && (
                <tr>
                  <td colSpan={4} className="py-4 text-center text-muted-foreground">
                    Nenhuma organização com assinatura ativa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>
    </div>
  );
}
