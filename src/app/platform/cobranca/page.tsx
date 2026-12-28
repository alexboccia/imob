import Link from "next/link";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import { precoEfetivoCents } from "@/lib/entitlements";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { ESTADOS_ASSINATURA } from "@/lib/assinatura";
import { mesAtual, mesValido, mesAnterior, proximoMes, intervaloDoMes, rotuloMes } from "@/lib/mes-cobranca";
import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { LancarFaturaForm } from "./LancarFaturaForm";
import { MarcarPagaForm, AnularFaturaForm } from "./FaturaAcoesForm";
import type { InvoiceStatus } from "@/generated/prisma/client";

function formatarData(data: Date | null): string {
  return data ? data.toLocaleDateString("pt-BR") : "—";
}

const LABEL_STATUS_INVOICE: Record<InvoiceStatus, string> = {
  OPEN: "Em aberto",
  PAID: "Paga",
  VOID: "Anulada",
  UNCOLLECTIBLE: "Incobrável",
};

export default async function CobrancaDashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ mes?: string }>;
}) {
  await requirePlatformOperator();
  const params = await searchParams;
  const mes = params.mes && mesValido(params.mes) ? params.mes : mesAtual();
  const { inicio, fim } = intervaloDoMes(mes);

  // Organization não é tenant-scoped — consulta direto via `prisma`, sem
  // bypass. subscriptions/invoices trazidos já filtrados/limitados pelo
  // Postgres: nenhuma lista completa carregada pra filtrar em memória.
  const organizacoes = await prisma.organization.findMany({
    where: { active: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      priceMonthlyCentsOverride: true,
      plan: { select: { name: true, priceMonthlyCents: true } },
      subscriptions: { orderBy: { createdAt: "desc" }, take: 1 },
      invoices: {
        where: { dueDate: { gte: inicio, lt: fim } },
        orderBy: { createdAt: "desc" },
        take: 1,
      },
    },
  });

  const linhas = organizacoes.map((org) => ({
    org,
    assinatura: org.subscriptions[0] ?? null,
    fatura: org.invoices[0] ?? null,
    valorMensal: precoEfetivoCents(org.priceMonthlyCentsOverride, org.plan.priceMonthlyCents),
  }));

  // MRR = soma do valor mensal efetivo só das organizações com
  // assinatura ACTIVE — nunca conta trial (não é receita) nem suspensa.
  const mrrAtivoCents = linhas
    .filter((l) => l.assinatura?.status === "ACTIVE")
    .reduce((soma, l) => soma + (l.valorMensal ?? 0), 0);

  const faturasDoMes = linhas.filter((l) => l.fatura !== null).map((l) => l.fatura!);
  const totalLancadoCents = faturasDoMes
    .filter((f) => f.status !== "VOID")
    .reduce((soma, f) => soma + f.amountCents, 0);
  const totalPagoCents = faturasDoMes
    .filter((f) => f.status === "PAID")
    .reduce((soma, f) => soma + f.amountCents, 0);
  const totalEmAbertoCents = faturasDoMes
    .filter((f) => f.status === "OPEN")
    .reduce((soma, f) => soma + f.amountCents, 0);

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Cobrança</h1>
          <p className="text-sm text-muted-foreground capitalize">{rotuloMes(mes)}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href={`/platform/cobranca?mes=${mesAnterior(mes)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            ← Mês anterior
          </Link>
          <Link href={`/platform/cobranca?mes=${mesAtual()}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Mês atual
          </Link>
          <Link
            href={`/platform/cobranca?mes=${proximoMes(mes)}`}
            className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
          >
            Próximo mês →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">MRR (assinaturas ativas)</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">R$ {reaisDeCentavos(mrrAtivoCents)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Lançado neste mês</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold">R$ {reaisDeCentavos(totalLancadoCents)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Recebido neste mês</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-green-600">R$ {reaisDeCentavos(totalPagoCents)}</p>
          </CardContent>
        </Card>
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="text-sm text-muted-foreground font-normal">Em aberto neste mês</CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-2xl font-semibold text-amber-600">R$ {reaisDeCentavos(totalEmAbertoCents)}</p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Organizações</CardTitle>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left text-muted-foreground border-b">
                <th className="py-2 pr-3 font-medium">Organização</th>
                <th className="py-2 pr-3 font-medium">Plano</th>
                <th className="py-2 pr-3 font-medium">Assinatura</th>
                <th className="py-2 pr-3 font-medium">Valor mensal</th>
                <th className="py-2 pr-3 font-medium">Próxima cobrança</th>
                <th className="py-2 pr-3 font-medium">Fatura do mês</th>
                <th className="py-2 pr-3 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y">
              {linhas.map(({ org, assinatura, fatura, valorMensal }) => (
                <tr key={org.id}>
                  <td className="py-2 pr-3">
                    <Link href={`/platform/organizations/${org.id}`} className="font-medium hover:underline">
                      {org.name}
                    </Link>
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
                  <td className="py-2 pr-3">{formatarData(assinatura?.currentPeriodEnd ?? null)}</td>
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
                      <LancarFaturaForm
                        organizationId={org.id}
                        mes={mes}
                        valorSugeridoReais={reaisDeCentavos(valorMensal)}
                      />
                    )}
                    {fatura && fatura.status === "OPEN" && (
                      <div className="flex items-center gap-2">
                        <MarcarPagaForm invoiceId={fatura.id} />
                        <AnularFaturaForm invoiceId={fatura.id} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
              {linhas.length === 0 && (
                <tr>
                  <td colSpan={7} className="py-4 text-center text-muted-foreground">
                    Nenhuma organização ativa.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </CardContent>
      </Card>

      <p className="text-xs text-muted-foreground">
        Registro manual — não há gateway de pagamento integrado. Lançar e marcar faturas aqui não cobra nem envia
        nada ao cliente sozinho.
      </p>
    </div>
  );
}
