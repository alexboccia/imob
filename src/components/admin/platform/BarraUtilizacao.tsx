import { Badge } from "@/components/ui/badge";
import {
  calcularPercentualUtilizacao,
  corUtilizacao,
  CLASSES_COR_UTILIZACAO,
} from "@/lib/platform/utilizacao-plano";

// Fase 151.3 — barra de progresso com os 4 limiares pedidos no brief.
// "Esses percentuais são alertas visuais, não novas regras de bloqueio"
// (brief, seção 151.3) — este componente nunca decide se uma ação é
// permitida, só representa visualmente o mesmo número que
// resolverEntitlementsOrganizacao já calcula.
export function BarraUtilizacao({
  label,
  total,
  limite,
}: {
  label: string;
  total: number;
  limite: number | null;
}) {
  const percentual = calcularPercentualUtilizacao(total, limite);

  if (percentual === null) {
    return (
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className="font-medium">
          {total} <Badge variant="secondary">ilimitado</Badge>
        </span>
      </div>
    );
  }

  const cor = corUtilizacao(percentual);
  const classes = CLASSES_COR_UTILIZACAO[cor];

  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between text-sm">
        <span className="text-muted-foreground">{label}</span>
        <span className={`font-medium ${classes.texto}`}>
          {total} / {limite} ({percentual}%)
        </span>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.min(percentual, 100)} aria-valuemin={0} aria-valuemax={100} aria-label={label}>
        <div className={`h-full rounded-full ${classes.barra}`} style={{ width: `${Math.min(percentual, 100)}%` }} />
      </div>
    </div>
  );
}
