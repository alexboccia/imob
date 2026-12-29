import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { ESTADOS_ASSINATURA } from "@/lib/assinatura";
import { formatarDataCalendario } from "@/lib/mes-cobranca";
import type { Subscription } from "@/generated/prisma/client";
import type { resolverEntitlementsOrganizacao, resolverEstadoAcessoOrganizacao } from "@/lib/entitlements";
import type { LinhaRelatorio } from "@/lib/billing/dashboard-financeiro";
import { CobrancaForm } from "../CobrancaForm";
import { OverridesForm } from "../OverridesForm";
import { AlterarPlanoForm } from "../AlterarPlanoForm";
import { EstenderTrialForm } from "../EstenderTrialForm";

// Fase 151.2 — Financeiro: integra com a Central Financeira (Fase 150)
// reaproveitando buscarRelatorioFaturas (lido em page.tsx) — nenhum
// segundo motor de cobrança. CobrancaForm/OverridesForm/AlterarPlanoForm/
// EstenderTrialForm preservados sem alteração de comportamento, só
// reagrupados nesta aba.
export function FinanceiroTab({
  organizationId,
  planoAtualId,
  planos,
  entitlements,
  isDemo,
  assinaturaAtual,
  organizationCreatedAtISO,
  planoIsTrial,
  diasRestantesTrial,
  estadoAcesso,
  faturas,
  overridesAtuais,
  precoOverrideAtualCents,
}: {
  organizationId: string;
  planoAtualId: string;
  planos: { id: string; name: string }[];
  entitlements: Awaited<ReturnType<typeof resolverEntitlementsOrganizacao>>;
  isDemo: boolean;
  assinaturaAtual: Subscription | null;
  organizationCreatedAtISO: string;
  planoIsTrial: boolean;
  diasRestantesTrial: number | null;
  estadoAcesso: Awaited<ReturnType<typeof resolverEstadoAcessoOrganizacao>>;
  faturas: LinhaRelatorio[];
  overridesAtuais: Parameters<typeof OverridesForm>[0]["overridesAtuais"];
  precoOverrideAtualCents: number | null;
}) {
  const faturasAbertas = faturas.filter((f) => f.status === "OPEN");
  const faturasVencidas = faturasAbertas.filter(
    (f) => f.dueDateISO && new Date(f.dueDateISO) < new Date()
  );

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Plano contratado</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <AlterarPlanoForm organizationId={organizationId} planoAtualId={planoAtualId} planos={planos} />
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm pt-2 border-t">
            <div>
              <span className="text-muted-foreground">Preço padrão do plano: </span>
              <span className="font-medium">
                {entitlements.priceMonthlyCentsPadrao != null
                  ? `R$ ${reaisDeCentavos(entitlements.priceMonthlyCentsPadrao)}`
                  : "—"}
              </span>
            </div>
            <div>
              <span className="text-muted-foreground">Preço efetivo: </span>
              <span className="font-medium">
                {entitlements.priceMonthlyCentsEfetivo != null
                  ? `R$ ${reaisDeCentavos(entitlements.priceMonthlyCentsEfetivo)}`
                  : "—"}
                {precoOverrideAtualCents != null && " (override)"}
              </span>
            </div>
          </div>
          {planoIsTrial && (
            <div className="space-y-2 pt-2 border-t">
              <p className="text-sm">
                <span className="text-muted-foreground">Trial: </span>
                {estadoAcesso.bloqueado && estadoAcesso.motivo === "TRIAL_EXPIRADO" ? (
                  <span className="text-destructive font-medium">expirado</span>
                ) : (
                  <span className="font-medium">
                    ativo
                    {diasRestantesTrial != null &&
                      ` — ${diasRestantesTrial} dia${diasRestantesTrial === 1 ? "" : "s"} restante${diasRestantesTrial === 1 ? "" : "s"}`}
                  </span>
                )}
                {assinaturaAtual && (
                  <span className="text-muted-foreground">
                    {" "}
                    ({formatarDataCalendario(assinaturaAtual.currentPeriodStart)} até{" "}
                    {formatarDataCalendario(assinaturaAtual.currentPeriodEnd)})
                  </span>
                )}
              </p>
              <EstenderTrialForm organizationId={organizationId} />
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">
            Cobrança
            {assinaturaAtual && (
              <Badge variant={assinaturaAtual.status === "ACTIVE" ? "default" : "secondary"} className="ml-2">
                {ESTADOS_ASSINATURA[assinaturaAtual.status].rotulo}
              </Badge>
            )}
          </CardTitle>
          <div className="flex gap-2">
            <Link
              href={`/platform/cobranca?tab=relatorios&organizationId=${organizationId}`}
              className={cn(buttonVariants({ variant: "outline", size: "sm" }))}
            >
              Ver na Central Financeira
            </Link>
            <Link
              href={`/platform/audit?search=${organizationId}`}
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}
            >
              Histórico
            </Link>
          </div>
        </CardHeader>
        <CardContent className="space-y-3">
          <p className="text-xs text-muted-foreground">
            Registro manual — não há gateway de pagamento integrado (ver src/lib/billing/provider.ts). Estas datas e
            este status não cobram nem renovam nada sozinhos: é o Super Admin que atualiza aqui conforme o pagamento
            real acontece fora do produto.
          </p>
          <CobrancaForm
            organizationId={organizationId}
            statusAtual={assinaturaAtual?.status ?? (planoIsTrial ? "TRIALING" : "ACTIVE")}
            dataInicioISO={assinaturaAtual?.currentPeriodStart?.toISOString() ?? organizationCreatedAtISO}
            dataProximaCobrancaISO={assinaturaAtual?.currentPeriodEnd?.toISOString() ?? null}
            cancelarAoFimDoPeriodo={assinaturaAtual?.cancelAtPeriodEnd ?? false}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">
            Faturas
            {isDemo && (
              <span className="ml-2 text-xs font-normal text-muted-foreground">
                (organização Demo — nunca aparece em receita real, ver Fase 150)
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3">
          <div className="flex gap-6 text-sm">
            <div>
              <p className="text-muted-foreground">Em aberto</p>
              <p className="text-lg font-semibold">{faturasAbertas.length}</p>
            </div>
            <div>
              <p className="text-muted-foreground">Vencidas</p>
              <p className="text-lg font-semibold text-destructive">{faturasVencidas.length}</p>
            </div>
          </div>
          <div className="divide-y">
            {faturas.slice(0, 12).map((f) => (
              <div key={f.invoiceId} className="flex items-center justify-between py-2 text-sm">
                <span>Vencimento {formatarDataCalendario(f.dueDateISO)}</span>
                <span className="font-medium">R$ {reaisDeCentavos(f.amountCents)}</span>
                <Badge variant={f.status === "PAID" ? "default" : f.status === "OPEN" ? "secondary" : "outline"}>
                  {f.status}
                </Badge>
              </div>
            ))}
            {faturas.length === 0 && (
              <p className="py-2 text-sm text-muted-foreground">Nenhuma fatura lançada para esta organização.</p>
            )}
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Overrides comerciais</CardTitle>
        </CardHeader>
        <CardContent>
          <OverridesForm
            organizationId={organizationId}
            precoOverrideAtualReais={reaisDeCentavos(precoOverrideAtualCents)}
            overridesAtuais={overridesAtuais}
          />
        </CardContent>
      </Card>
    </div>
  );
}
