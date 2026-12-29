import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent } from "@/components/ui/card";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { formatarDataCalendario } from "@/lib/mes-cobranca";
import type { OrganizacaoDoPlano } from "@/lib/platform/plano-detalhe";

const RÓTULO_STATUS_ASSINATURA: Record<string, string> = {
  TRIALING: "Trial",
  ACTIVE: "Ativa",
  PAST_DUE: "Em atraso",
  CANCELED: "Cancelada",
};

// Fase 152.3 — Organizações vinculadas a este plano: nome, status
// operacional, status da assinatura, Demo, valor efetivamente
// contratado (precoEfetivoCents — pode divergir do catálogo quando há
// override), utilização e próxima cobrança. Mesmo padrão de
// AssinaturasTab de Cobrança (Fase 150), escopado a um único plano.
export function OrganizacoesTab({ organizacoes }: { organizacoes: OrganizacaoDoPlano[] }) {
  if (organizacoes.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          Nenhuma organização está vinculada a este plano no momento.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[720px] border-collapse text-sm">
        <thead>
          <tr className="border-b text-left text-xs text-muted-foreground">
            <th className="py-2 pr-4">Organização</th>
            <th className="py-2 px-4">Status</th>
            <th className="py-2 px-4">Assinatura</th>
            <th className="py-2 px-4">Valor contratado</th>
            <th className="py-2 px-4">Usuários / Imóveis</th>
            <th className="py-2 px-4">Próxima cobrança</th>
          </tr>
        </thead>
        <tbody>
          {organizacoes.map((org) => (
            <tr key={org.id} className="border-b">
              <td className="py-2 pr-4">
                <Link href={`/platform/organizations/${org.id}`} className="font-medium hover:underline">
                  {org.name}
                </Link>
              </td>
              <td className="py-2 px-4">
                <div className="flex flex-wrap gap-1">
                  {org.active ? (
                    <Badge className="bg-green-600 text-white">Ativa</Badge>
                  ) : (
                    <Badge variant="destructive">Suspensa</Badge>
                  )}
                  {org.isDemo && <Badge variant="secondary">Demo</Badge>}
                </div>
              </td>
              <td className="py-2 px-4">
                {org.subscriptionStatus ? (
                  <Badge variant="outline">{RÓTULO_STATUS_ASSINATURA[org.subscriptionStatus] ?? org.subscriptionStatus}</Badge>
                ) : (
                  <span className="text-muted-foreground">—</span>
                )}
              </td>
              <td className="py-2 px-4">
                {org.valorContratadoCents != null ? `R$ ${reaisDeCentavos(org.valorContratadoCents)}` : "—"}
                {org.temOverridePreco && (
                  <span className="ml-1 text-xs text-amber-600" title="Preço diferente do catálogo — protegido de futuras alterações do plano">
                    (override)
                  </span>
                )}
              </td>
              <td className="py-2 px-4 text-muted-foreground">
                {org.membersCount} / {org.propertiesCount}
              </td>
              <td className="py-2 px-4 text-muted-foreground">{formatarDataCalendario(org.proximaCobrancaISO)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
