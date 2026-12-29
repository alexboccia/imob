import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import type { resolverEntitlementsOrganizacao } from "@/lib/entitlements";

function LinhaUso({ label, total, limite }: { label: string; total: number; limite: number | null }) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">
        {total} / {limite === null ? "ilimitado" : limite}
      </span>
    </div>
  );
}

// Fase 151.2 — Utilização: mesmas 4 métricas já existentes na ficha
// antiga (usuários, imóveis, clientes CRM, fotos por imóvel), agora em
// aba própria. Barras de progresso coloridas (verde/amarelo/laranja/
// vermelho) pedidas no brief são escopo da Fase 151.3 — aqui mantém a
// exibição numérica já homologada, sem inventar um segundo cálculo de
// limite paralelo a resolverEntitlementsOrganizacao.
export function UtilizacaoTab({
  entitlements,
  activeMembersCount,
  propertiesCount,
  personCount,
}: {
  entitlements: Awaited<ReturnType<typeof resolverEntitlementsOrganizacao>>;
  activeMembersCount: number;
  propertiesCount: number;
  personCount: number;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Utilização dos limites do plano</CardTitle>
      </CardHeader>
      <CardContent className="space-y-1.5">
        <LinhaUso label="Usuários ativos" total={activeMembersCount} limite={entitlements.limites.USERS} />
        <LinhaUso label="Imóveis ativos" total={propertiesCount} limite={entitlements.limites.PROPERTIES} />
        <LinhaUso label="Clientes CRM" total={personCount} limite={entitlements.limites.CRM_CLIENTS} />
        <div className="flex items-center justify-between text-sm">
          <span className="text-muted-foreground">Fotos por imóvel</span>
          <span className="font-medium">
            até{" "}
            {entitlements.limites.PHOTOS_PER_PROPERTY === null
              ? "ilimitado"
              : entitlements.limites.PHOTOS_PER_PROPERTY}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}
