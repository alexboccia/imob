import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import type { Onboarding } from "@/lib/platform/onboarding";
import type { resolverEntitlementsOrganizacao, resolverEstadoAcessoOrganizacao } from "@/lib/entitlements";
import type { Subscription } from "@/generated/prisma/client";

type Organization = {
  id: string;
  slug: string;
  active: boolean;
  isDemo: boolean;
  createdAt: Date;
};

// Fase 151.2 — Visão geral: identidade, status, indicadores de uso
// resumidos e atalhos para as demais abas. O card de Onboarding é
// reaproveitado de resolverOnboarding (já existia antes desta fase,
// não duplicado aqui).
export function VisaoGeralTab({
  organization,
  entitlements,
  estadoAcesso,
  assinaturaAtual,
  onboarding,
  diasRestantesTrial,
  temDominioPendente,
}: {
  organization: Organization;
  entitlements: Awaited<ReturnType<typeof resolverEntitlementsOrganizacao>>;
  estadoAcesso: Awaited<ReturnType<typeof resolverEstadoAcessoOrganizacao>>;
  assinaturaAtual: Subscription | null;
  onboarding: Onboarding;
  diasRestantesTrial: number | null;
  temDominioPendente: boolean;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Onboarding
            {onboarding.publicationStatus === "PRONTO" ? (
              <Badge className="ml-2 bg-green-600 text-white">Pronta para publicação</Badge>
            ) : (
              <Badge variant="secondary" className="ml-2">
                {onboarding.publicationStatus.replace("PENDENTE_", "Pendente: ").toLowerCase()}
              </Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <ul className="grid grid-cols-1 sm:grid-cols-2 gap-x-4 gap-y-1 text-sm">
            {onboarding.itens.map((item) => (
              <li key={item.chave} className="flex items-center gap-2">
                <span
                  className={
                    item.status === "CONCLUIDO"
                      ? "text-green-600"
                      : item.status === "EM_ANDAMENTO"
                        ? "text-amber-600"
                        : "text-muted-foreground"
                  }
                >
                  {item.status === "CONCLUIDO" ? "✓" : item.status === "EM_ANDAMENTO" ? "…" : "○"}
                </span>
                <span className={item.status === "PENDENTE" ? "text-muted-foreground" : ""}>{item.label}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Link href={`/platform/organizations/${organization.id}?tab=utilizacao`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Imóveis / limite</p>
              <p className="text-lg font-semibold">
                {entitlements.limites.PROPERTIES === null ? "ilimitado" : entitlements.limites.PROPERTIES}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/organizations/${organization.id}?tab=usuarios`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Usuários / limite</p>
              <p className="text-lg font-semibold">
                {entitlements.limites.USERS === null ? "ilimitado" : entitlements.limites.USERS}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/organizations/${organization.id}?tab=financeiro`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Assinatura</p>
              <p className="text-lg font-semibold">
                {assinaturaAtual ? assinaturaAtual.status : estadoAcesso.bloqueado ? "Bloqueado" : "—"}
                {diasRestantesTrial != null && !estadoAcesso.bloqueado && (
                  <span className="text-xs font-normal text-muted-foreground"> · {diasRestantesTrial}d trial</span>
                )}
              </p>
            </CardContent>
          </Card>
        </Link>
        <Link href={`/platform/organizations/${organization.id}?tab=dominios`}>
          <Card>
            <CardContent className="py-4">
              <p className="text-xs text-muted-foreground">Domínio</p>
              <p className="text-lg font-semibold">
                {temDominioPendente ? (
                  <span className="text-amber-600">Pendente</span>
                ) : (
                  "Ver"
                )}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
