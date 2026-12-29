import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { BarraUtilizacao } from "@/components/admin/platform/BarraUtilizacao";
import type { resolverEntitlementsOrganizacao } from "@/lib/entitlements";

// Fase 151.3 — barras de progresso com os limiares verde/amarelo/
// laranja/vermelho pedidas no brief, sobre os MESMOS limites já
// resolvidos por resolverEntitlementsOrganizacao (nenhum segundo
// cálculo de limite paralelo). Fotos por imóvel continua sem barra: é
// um teto por UPLOAD, não um total acumulado contra um limite — não
// existe "percentual utilizado" com sentido pra essa feature.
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
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="text-base">Utilização dos limites do plano</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <BarraUtilizacao label="Usuários ativos" total={activeMembersCount} limite={entitlements.limites.USERS} />
          <BarraUtilizacao label="Imóveis ativos" total={propertiesCount} limite={entitlements.limites.PROPERTIES} />
          <BarraUtilizacao label="Clientes CRM" total={personCount} limite={entitlements.limites.CRM_CLIENTS} />
          <div className="flex items-center justify-between text-sm pt-2 border-t">
            <span className="text-muted-foreground">Fotos por imóvel (teto por upload, não acumulado)</span>
            <span className="font-medium">
              até{" "}
              {entitlements.limites.PHOTOS_PER_PROPERTY === null
                ? "ilimitado"
                : entitlements.limites.PHOTOS_PER_PROPERTY}
            </span>
          </div>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Armazenamento</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="flex items-center justify-between text-sm">
            <span className="text-muted-foreground">Uso de armazenamento (Cloudflare R2)</span>
            <Badge variant="secondary">Indisponível</Badge>
          </div>
          <p className="mt-2 text-xs text-muted-foreground">
            Não existe hoje uma métrica confiável de bytes usados por organização (Media não guarda tamanho de
            arquivo) — varrer o R2 inteiro a cada abertura desta página teria custo alto e seria refeito em toda
            visita. Mostrar um valor estimado aqui seria inventar uma medição que não existe; por isso o indicador
            fica explicitamente &ldquo;indisponível&rdquo; até existir uma contabilização eficiente (ex: gravar o
            tamanho no upload) — ver pendências na documentação técnica.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
