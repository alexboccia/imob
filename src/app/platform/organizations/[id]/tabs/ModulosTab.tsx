import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

type Organization = {
  plan: { planModules: { id: string; enabled: boolean; module: { name: string } }[] };
};

export function ModulosTab({ organization }: { organization: Organization }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Módulos habilitados pelo plano</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="flex flex-wrap gap-2">
          {organization.plan.planModules.map((pm) => (
            <Badge key={pm.id} variant={pm.enabled ? "default" : "secondary"} className={pm.enabled ? "" : "text-muted-foreground"}>
              {pm.module.name}
            </Badge>
          ))}
          {organization.plan.planModules.length === 0 && (
            <p className="text-sm text-muted-foreground">Este plano não tem módulos configurados.</p>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
