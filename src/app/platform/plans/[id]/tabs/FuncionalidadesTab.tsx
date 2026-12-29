import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

type PlanModule = { id: string; enabled: boolean; module: { name: string } };

// Fase 152.3 — Funcionalidades: mesmos badges que já existiam na ficha
// antiga (Fase P.9), só movidos para aba própria. A associação
// módulo↔plano continua editada em /editar (EditarPlanoForm) — nenhum
// segundo mecanismo de controle de funcionalidades criado aqui (brief,
// seção 7: "não crie um segundo mecanismo de controle").
export function FuncionalidadesTab({ planModules }: { planModules: PlanModule[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Módulos</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {planModules.map((pm) => (
            <Badge key={pm.id} variant={pm.enabled ? "default" : "secondary"} className={pm.enabled ? "" : "text-muted-foreground"}>
              {pm.module.name}
            </Badge>
          ))}
          {planModules.length === 0 && (
            <p className="text-sm text-muted-foreground">Nenhum módulo associado a este plano.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
