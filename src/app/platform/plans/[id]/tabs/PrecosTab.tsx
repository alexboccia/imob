import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { reaisDeCentavos } from "@/lib/plan-schema";
import type { AlteracaoPrecoPlano } from "@/lib/platform/plano-detalhe";
import { AnaliseImpactoForm } from "../AnaliseImpactoForm";

type Plano = {
  id: string;
  priceMonthlyCents: number | null;
  isTrial: boolean;
  trialDays: number | null;
};

// Fase 152.3 — Preços e condições comerciais. "Preço anual" não existe
// no schema (só priceMonthlyCents) — não inventado. O histórico de
// alterações reaproveita PlatformAuditLog (ação PLAN_UPDATED, já
// gravada desde a Fase P.9), nunca uma tabela nova de versionamento —
// essa tabela só seria justificada se a Fase 152.4 precisar de vigência
// futura agendada, o que ainda não existe.
export function PrecosTab({
  plano,
  historico,
  organizacoes,
}: {
  plano: Plano;
  historico: AlteracaoPrecoPlano[];
  organizacoes: { id: string; name: string }[];
}) {
  return (
    <div className="space-y-4">
      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2">
          <CardTitle className="text-base">Condições comerciais atuais</CardTitle>
          <Link href={`/platform/plans/${plano.id}/editar`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
            Editar plano
          </Link>
        </CardHeader>
        <CardContent className="space-y-2 text-sm">
          <p>
            <span className="text-muted-foreground">Preço mensal: </span>
            <span className="font-medium">
              {plano.priceMonthlyCents != null ? `R$ ${reaisDeCentavos(plano.priceMonthlyCents)}` : "sem preço definido"}
            </span>
          </p>
          <p>
            <span className="text-muted-foreground">Preço anual: </span>
            <span className="text-muted-foreground">não suportado nesta versão (sem campo próprio no catálogo)</span>
          </p>
          <p>
            <span className="text-muted-foreground">Período de avaliação: </span>
            <span className="font-medium">
              {plano.isTrial && plano.trialDays != null ? `${plano.trialDays} dias` : "sem avaliação"}
            </span>
          </p>
          <p className="text-xs text-amber-600 pt-2 border-t">
            Alterar o preço/limites deste plano afeta imediatamente toda organização vinculada que não tenha um
            override comercial próprio (ver aba Organizações) — não é cobrança retroativa, mas também não é um preço
            &ldquo;só para novas contratações&rdquo;: é uma decisão V1 deliberada (ver
            src/app/platform/plans/[id]/actions.ts).
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Análise de impacto e alteração de preço</CardTitle>
        </CardHeader>
        <CardContent>
          <AnaliseImpactoForm planId={plano.id} precoAtualCents={plano.priceMonthlyCents} organizacoes={organizacoes} />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Histórico de alterações de preço</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="divide-y">
            {historico.map((alteracao, i) => (
              <div key={i} className="flex items-center justify-between py-2 text-sm">
                <span className="text-muted-foreground">
                  {alteracao.createdAt.toLocaleString("pt-BR")} · {alteracao.operadorNome}
                </span>
                <span className="font-medium">
                  {alteracao.precoAntesCents != null ? `R$ ${reaisDeCentavos(alteracao.precoAntesCents)}` : "—"} → {" "}
                  {alteracao.precoDepoisCents != null ? `R$ ${reaisDeCentavos(alteracao.precoDepoisCents)}` : "—"}
                </span>
              </div>
            ))}
            {historico.length === 0 && (
              <p className="py-2 text-sm text-muted-foreground">
                Nenhuma alteração de preço registrada para este plano ainda.
              </p>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
