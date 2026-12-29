import Link from "next/link";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

const RÓTULO_FEATURE: Record<string, string> = {
  PROPERTIES: "Imóveis ativos",
  PHOTOS_PER_PROPERTY: "Fotos por imóvel",
  USERS: "Usuários",
  CRM_CLIENTS: "Clientes CRM",
};

// Fase 152.3 — Limites: edição continua centralizada em /editar
// (EditarPlanoForm já cobre os 4 limites editáveis hoje,
// FEATURES_EDITAVEIS_PLANO em plan-schema.ts) — esta aba é leitura,
// evitando duplicar o formulário em dois lugares.
export function LimitesTab({
  planId,
  planLimits,
}: {
  planId: string;
  planLimits: { feature: string; limit: number | null }[];
}) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">Limites contratados</CardTitle>
        <Link href={`/platform/plans/${planId}/editar`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Editar limites
        </Link>
      </CardHeader>
      <CardContent>
        <div className="divide-y">
          {planLimits.map((limite) => (
            <div key={limite.feature} className="flex items-center justify-between py-2 text-sm">
              <span className="text-muted-foreground">{RÓTULO_FEATURE[limite.feature] ?? limite.feature}</span>
              <span className="font-medium">{limite.limit === null ? "Ilimitado" : limite.limit}</span>
            </div>
          ))}
          {planLimits.length === 0 && (
            <p className="py-2 text-sm text-muted-foreground">Nenhum limite definido — tudo ilimitado.</p>
          )}
        </div>
        <p className="mt-3 text-xs text-muted-foreground">
          Armazenamento: sem limite configurável hoje (mesma conclusão da Fase 151.3 — nenhuma métrica confiável de
          bytes por organização).
        </p>
      </CardContent>
    </Card>
  );
}
