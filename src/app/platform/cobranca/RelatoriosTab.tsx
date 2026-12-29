import { prisma } from "@/lib/prisma";
import { buscarRelatorioFaturas } from "@/lib/billing/dashboard-financeiro";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import type { InvoiceStatus } from "@/generated/prisma/client";

const LABEL_STATUS: Record<InvoiceStatus, string> = {
  OPEN: "Em aberto",
  PAID: "Paga",
  VOID: "Anulada",
  UNCOLLECTIBLE: "Incobrável",
};

function formatarData(iso: string | null): string {
  return iso ? new Date(iso).toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" }) : "—";
}

export async function RelatoriosTab({
  filtros,
}: {
  filtros: { inicio?: string; fim?: string; organizationId?: string; planId?: string; status?: string };
}) {
  const status =
    filtros.status && ["OPEN", "PAID", "VOID", "UNCOLLECTIBLE"].includes(filtros.status)
      ? (filtros.status as InvoiceStatus)
      : undefined;

  const [linhas, organizacoes, planos] = await Promise.all([
    buscarRelatorioFaturas({
      inicioISO: filtros.inicio,
      fimISO: filtros.fim,
      organizationId: filtros.organizationId,
      planId: filtros.planId,
      status,
    }),
    prisma.organization.findMany({ where: { isDemo: false }, select: { id: true, name: true }, orderBy: { name: "asc" } }),
    prisma.plan.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const totalCents = linhas.reduce((soma, l) => soma + l.amountCents, 0);
  const querystring = new URLSearchParams(
    Object.entries(filtros).filter(([, valor]) => valor) as [string, string][]
  ).toString();

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Filtros</CardTitle>
        </CardHeader>
        <CardContent>
          <form method="get" action="/platform/cobranca" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <input type="hidden" name="tab" value="relatorios" />
            <div className="space-y-1">
              <label htmlFor="inicio" className="text-xs text-muted-foreground">
                De
              </label>
              <input
                id="inicio"
                type="date"
                name="inicio"
                defaultValue={filtros.inicio?.slice(0, 10)}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="fim" className="text-xs text-muted-foreground">
                Até
              </label>
              <input
                id="fim"
                type="date"
                name="fim"
                defaultValue={filtros.fim?.slice(0, 10)}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              />
            </div>
            <div className="space-y-1">
              <label htmlFor="organizationId" className="text-xs text-muted-foreground">
                Organização
              </label>
              <select
                id="organizationId"
                name="organizationId"
                defaultValue={filtros.organizationId ?? ""}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                <option value="">Todas</option>
                {organizacoes.map((org) => (
                  <option key={org.id} value={org.id}>
                    {org.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="planId" className="text-xs text-muted-foreground">
                Plano
              </label>
              <select
                id="planId"
                name="planId"
                defaultValue={filtros.planId ?? ""}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                <option value="">Todos</option>
                {planos.map((plano) => (
                  <option key={plano.id} value={plano.id}>
                    {plano.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <label htmlFor="status" className="text-xs text-muted-foreground">
                Status
              </label>
              <select
                id="status"
                name="status"
                defaultValue={filtros.status ?? ""}
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
              >
                <option value="">Todos</option>
                {(Object.keys(LABEL_STATUS) as InvoiceStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {LABEL_STATUS[s]}
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2 lg:col-span-5 flex items-center gap-2">
              <Button type="submit" size="sm">
                Filtrar
              </Button>
              <a
                href={`/api/platform/cobranca/export?${querystring}`}
                className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
              >
                Exportar CSV (abre no Excel)
              </a>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Resultado ({linhas.length}) — total R$ {reaisDeCentavos(totalCents)}
          </CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {linhas.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma fatura encontrada com estes filtros.</p>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-muted-foreground border-b">
                  <th className="py-2 pr-3 font-medium">Organização</th>
                  <th className="py-2 pr-3 font-medium">Plano</th>
                  <th className="py-2 pr-3 font-medium">Status</th>
                  <th className="py-2 pr-3 font-medium">Valor</th>
                  <th className="py-2 pr-3 font-medium">Vencimento</th>
                  <th className="py-2 pr-3 font-medium">Pago em</th>
                </tr>
              </thead>
              <tbody className="divide-y">
                {linhas.map((linha) => (
                  <tr key={linha.invoiceId}>
                    <td className="py-2 pr-3">{linha.organizationName}</td>
                    <td className="py-2 pr-3">{linha.planoNome}</td>
                    <td className="py-2 pr-3">
                      <Badge variant={linha.status === "PAID" ? "default" : linha.status === "VOID" ? "outline" : "secondary"}>
                        {LABEL_STATUS[linha.status]}
                      </Badge>
                    </td>
                    <td className="py-2 pr-3">R$ {reaisDeCentavos(linha.amountCents)}</td>
                    <td className="py-2 pr-3">{formatarData(linha.dueDateISO)}</td>
                    <td className="py-2 pr-3">{formatarData(linha.paidAtISO)}</td>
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
