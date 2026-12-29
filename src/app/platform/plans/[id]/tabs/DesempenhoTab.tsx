import { Card, CardContent } from "@/components/ui/card";
import { reaisDeCentavos } from "@/lib/plan-schema";
import type { DesempenhoPlano } from "@/lib/platform/plano-detalhe";

function CardMetrica({ label, valor, nota }: { label: string; valor: string; nota?: string }) {
  return (
    <Card>
      <CardContent className="py-4">
        <p className="text-xs text-muted-foreground">{label}</p>
        <p className="text-lg font-semibold">{valor}</p>
        {nota && <p className="text-[11px] text-muted-foreground mt-0.5">{nota}</p>}
      </CardContent>
    </Card>
  );
}

// Fase 152.3 — Desempenho: MRR/ARR/assinaturas ativas/novas
// assinaturas são exatos (fonte: Subscription/BillingEvent, mesma
// regra de exclusão de Demo da Fase 150). Cancelamentos deste plano
// são uma APROXIMAÇÃO documentada (ver plano-detalhe.ts) — nunca
// apresentados como número exato. Churn por plano não é calculado
// aqui por esse mesmo motivo: dividir um número aproximado por outro
// composto a margem de erro, sem ganho real de informação.
export function DesempenhoTab({ dados }: { dados: DesempenhoPlano }) {
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <CardMetrica label="MRR deste plano" valor={`R$ ${reaisDeCentavos(dados.mrrCents)}`} />
        <CardMetrica label="ARR deste plano" valor={`R$ ${reaisDeCentavos(dados.arrCents)}`} />
        <CardMetrica label="Assinaturas ativas" valor={String(dados.assinaturasAtivas)} />
        <CardMetrica label="Novas assinaturas no mês" valor={String(dados.novasAssinaturasMes)} />
      </div>
      <Card>
        <CardContent className="py-4">
          <p className="text-xs text-muted-foreground">Cancelamentos no mês (aproximado)</p>
          <p className="text-lg font-semibold">{dados.cancelamentosMesAproximado}</p>
          <p className="mt-1 text-xs text-muted-foreground">
            Aproximação: conta organizações que estão HOJE neste plano com a assinatura mais recente cancelada no
            mês. Uma organização que trocou de plano antes ou depois de cancelar pode não aparecer aqui nem no plano
            anterior — BillingEvent de cancelamento não registra o plano no momento do evento. Upgrades/downgrades
            específicos deste plano não são calculáveis hoje pelo mesmo motivo (sem histórico de &ldquo;plano
            anterior&rdquo;).
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
