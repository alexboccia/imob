import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import type { Onboarding } from "@/lib/platform/onboarding";
import type { resolverEntitlementsOrganizacao, resolverEstadoAcessoOrganizacao } from "@/lib/entitlements";
import type { Subscription, OnboardingManualStep } from "@/generated/prisma/client";
import { EtapaOnboardingForm } from "../EtapaOnboardingForm";
import { DominioNaoAplicavelForm } from "../DominioNaoAplicavelForm";

type Organization = {
  id: string;
  slug: string;
  active: boolean;
  isDemo: boolean;
  createdAt: Date;
};

const RÓTULO_STATUS_IMPLANTACAO: Record<Onboarding["statusImplantacao"], string> = {
  NAO_INICIADA: "Não iniciada",
  EM_ANDAMENTO: "Em andamento",
  COM_PENDENCIAS: "Com pendências",
  CONCLUIDA: "Concluída",
};

const VARIANTE_STATUS_IMPLANTACAO: Record<Onboarding["statusImplantacao"], string> = {
  NAO_INICIADA: "bg-muted text-muted-foreground",
  EM_ANDAMENTO: "bg-amber-500 text-white",
  COM_PENDENCIAS: "bg-red-600 text-white",
  CONCLUIDA: "bg-green-600 text-white",
};

// Fase 151.2 (abas) / 151.4 (checklist de implantação estendido) —
// Visão geral: identidade, status, indicadores de uso resumidos e
// atalhos para as demais abas. O checklist reaproveita resolverOnboarding
// (Fase P.10), estendido na 151.4 com etapas automáticas novas
// (assinatura, primeiros imóveis) e 2 etapas manuais (treinamento,
// implantação concluída) — nenhum cálculo duplicado.
export function VisaoGeralTab({
  organization,
  entitlements,
  estadoAcesso,
  assinaturaAtual,
  onboarding,
  diasRestantesTrial,
  temDominioPendente,
  temDominioCustomCadastrado,
  etapaTreinamento,
  etapaImplantacao,
  etapaDominio,
}: {
  organization: Organization;
  entitlements: Awaited<ReturnType<typeof resolverEntitlementsOrganizacao>>;
  estadoAcesso: Awaited<ReturnType<typeof resolverEstadoAcessoOrganizacao>>;
  assinaturaAtual: Subscription | null;
  onboarding: Onboarding;
  diasRestantesTrial: number | null;
  temDominioPendente: boolean;
  temDominioCustomCadastrado: boolean;
  etapaTreinamento: OnboardingManualStep | null;
  etapaImplantacao: OnboardingManualStep | null;
  etapaDominio: OnboardingManualStep | null;
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2">
          <CardTitle className="text-base">Implantação</CardTitle>
          <div className="flex items-center gap-2">
            <Badge className={VARIANTE_STATUS_IMPLANTACAO[onboarding.statusImplantacao]}>
              {RÓTULO_STATUS_IMPLANTACAO[onboarding.statusImplantacao]}
            </Badge>
            {onboarding.publicationStatus === "PRONTO" ? (
              <Badge className="bg-green-600 text-white">Pronta para publicação</Badge>
            ) : (
              <Badge variant="secondary">
                {onboarding.publicationStatus.replace("PENDENTE_", "Pendente: ").toLowerCase()}
              </Badge>
            )}
          </div>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1">
            <div className="flex items-center justify-between text-sm">
              <span className="text-muted-foreground">Progresso (etapas aplicáveis)</span>
              <span className="font-medium">{onboarding.percentualConclusao}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-primary"
                style={{ width: `${onboarding.percentualConclusao}%` }}
              />
            </div>
          </div>

          <ul className="grid grid-cols-1 gap-x-4 gap-y-2 text-sm sm:grid-cols-2">
            {onboarding.itens.map((item) => (
              <li key={item.chave} className={item.aplicavel ? "" : "opacity-50"}>
                <div className="flex items-center gap-2">
                  <span
                    className={
                      !item.aplicavel
                        ? "text-muted-foreground"
                        : item.status === "CONCLUIDO"
                          ? "text-green-600"
                          : item.status === "EM_ANDAMENTO"
                            ? "text-amber-600"
                            : "text-muted-foreground"
                    }
                  >
                    {!item.aplicavel ? "—" : item.status === "CONCLUIDO" ? "✓" : item.status === "EM_ANDAMENTO" ? "…" : "○"}
                  </span>
                  <span className={item.aplicavel && item.status !== "PENDENTE" ? "" : "text-muted-foreground"}>
                    {item.label}
                    {!item.aplicavel && " (não aplicável)"}
                  </span>
                </div>
                {item.chave === "treinamento_cliente" && (
                  <div className="mt-1 pl-6">
                    <EtapaOnboardingForm
                      organizationId={organization.id}
                      chave="treinamento_cliente"
                      concluida={item.status === "CONCLUIDO"}
                      observacoesAtuais={etapaTreinamento?.observacoes ?? null}
                    />
                  </div>
                )}
                {item.chave === "implantacao_concluida" && (
                  <div className="mt-1 pl-6">
                    <EtapaOnboardingForm
                      organizationId={organization.id}
                      chave="implantacao_concluida"
                      concluida={item.status === "CONCLUIDO"}
                      observacoesAtuais={etapaImplantacao?.observacoes ?? null}
                    />
                  </div>
                )}
                {item.chave === "dominio_cadastrado" && !temDominioCustomCadastrado && (
                  <div className="mt-1 pl-6">
                    <DominioNaoAplicavelForm
                      organizationId={organization.id}
                      naoAplicavel={etapaDominio?.naoAplicavel ?? false}
                    />
                  </div>
                )}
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
                {temDominioPendente ? <span className="text-amber-600">Pendente</span> : "Ver"}
              </p>
            </CardContent>
          </Card>
        </Link>
      </div>
    </div>
  );
}
