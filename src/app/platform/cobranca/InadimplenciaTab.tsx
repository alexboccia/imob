import Link from "next/link";
import { buscarFaturasVencidas } from "@/lib/billing/dashboard-financeiro";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { MarcarPagaForm, AnularFaturaForm } from "./FaturaAcoesForm";

function formatarData(iso: string): string {
  return new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

export async function InadimplenciaTab() {
  const faturasVencidas = await buscarFaturasVencidas();
  const totalCents = faturasVencidas.reduce((soma, f) => soma + f.amountCents, 0);

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-sm text-muted-foreground font-normal">Total vencido (todas as organizações)</CardTitle>
        </CardHeader>
        <CardContent>
          <p className="text-2xl font-semibold text-red-600">R$ {reaisDeCentavos(totalCents)}</p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Faturas vencidas</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {faturasVencidas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma fatura vencida — tudo em dia.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-2 pr-3 font-medium">Organização</th>
                  <th className="py-2 pr-3 font-medium">Vencimento</th>
                  <th className="py-2 pr-3 font-medium">Dias em atraso</th>
                  <th className="py-2 pr-3 font-medium">Valor</th>
                  <th className="py-2 pr-3 font-medium" />
                </tr>
              </thead>
              <tbody className="divide-y">
                {faturasVencidas.map((f) => (
                  <tr key={f.invoiceId}>
                    <td className="py-2 pr-3">
                      <Link href={`/platform/organizations/${f.organizationId}`} className="font-medium hover:underline">
                        {f.organizationName}
                      </Link>
                    </td>
                    <td className="py-2 pr-3">{formatarData(f.dueDateISO)}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={f.diasEmAtraso > 30 ? "destructive" : "secondary"}>{f.diasEmAtraso} dia(s)</Badge>
                    </td>
                    <td className="py-2 pr-3">R$ {reaisDeCentavos(f.amountCents)}</td>
                    <td className="py-2 pr-3">
                      <div className="flex items-center gap-2">
                        <MarcarPagaForm invoiceId={f.invoiceId} />
                        <AnularFaturaForm invoiceId={f.invoiceId} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
