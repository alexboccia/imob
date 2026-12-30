import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { buscarMonitoramentoUtilizacao, type OrganizacaoMonitorada } from "@/lib/platform/monitoramento-utilizacao";

const VARIANTE_COR: Record<NonNullable<OrganizacaoMonitorada["corMaisCritica"]>, string> = {
  verde: "bg-green-600 text-white",
  amarelo: "bg-amber-500 text-white",
  laranja: "bg-orange-500 text-white",
  vermelho: "bg-red-600 text-white",
};

function Lista({ titulo, organizacoes, vazio }: { titulo: string; organizacoes: OrganizacaoMonitorada[]; vazio: string }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">
          {titulo} <span className="text-muted-foreground font-normal">({organizacoes.length})</span>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {organizacoes.length === 0 ? (
          <p className="text-sm text-muted-foreground">{vazio}</p>
        ) : (
          <div className="divide-y">
            {organizacoes.map((org) => (
              <div key={org.id} className="flex items-center justify-between py-2 text-sm">
                <div>
                  <Link href={`/platform/organizations/${org.id}`} className="font-medium hover:underline">
                    {org.name}
                  </Link>
                  <p className="text-xs text-muted-foreground">
                    {org.planName}
                    {org.percentualProperties != null && ` · Imóveis ${org.percentualProperties}%`}
                    {org.percentualUsers != null && ` · Usuários ${org.percentualUsers}%`}
                  </p>
                </div>
                {org.corMaisCritica && <Badge className={VARIANTE_COR[org.corMaisCritica]}>{org.corMaisCritica}</Badge>}
              </div>
            ))}
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Fase 152.5 — Monitoramento de utilização: integra a Central de Planos
// à Central de Organizações (Fase 151), reaproveitando os limiares da
// Fase 151.3. Uma única consulta batched — nunca uma varredura de
// storage/R2 (sem métrica confiável, mesma conclusão já documentada).
export default async function MonitoramentoUtilizacaoPage() {
  await requirePlatformOperator();
  const dados = await buscarMonitoramentoUtilizacao();

  const RÓTULO_RECURSO: Record<string, string> = { PROPERTIES: "Imóveis ativos", USERS: "Usuários" };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-semibold">Monitoramento de utilização</h1>
          <p className="text-sm text-muted-foreground">
            Organizações reais (não Demo, ativas) classificadas pelos mesmos limiares da ficha de Organizações.
          </p>
        </div>
        <Link href="/platform/plans" className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Voltar
        </Link>
      </div>

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-muted-foreground">Recurso com maior utilização média na plataforma</p>
            <p className="text-lg font-semibold">
              {dados.recursoMaisUtilizadoPlataforma ? RÓTULO_RECURSO[dados.recursoMaisUtilizadoPlataforma] : "—"}
            </p>
            <p className="text-xs text-muted-foreground mt-1">
              Imóveis: {dados.mediaPercentualProperties != null ? `${Math.round(dados.mediaPercentualProperties)}%` : "—"} ·
              Usuários: {dados.mediaPercentualUsers != null ? `${Math.round(dados.mediaPercentualUsers)}%` : "—"}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="py-4">
            <p className="text-xs text-muted-foreground">Oportunidades de upgrade</p>
            <p className="text-lg font-semibold">{dados.oportunidadesDeUpgrade.length}</p>
            <p className="text-xs text-muted-foreground mt-1">
              Organizações quase no limite ou acima, num plano que não é o de maior nível.
            </p>
          </CardContent>
        </Card>
      </div>

      <Lista
        titulo="No limite ou acima"
        organizacoes={dados.organizacoesNoLimiteOuAcima}
        vazio="Nenhuma organização atingiu ou ultrapassou seus limites."
      />
      <Lista
        titulo="Quase no limite (90-99%)"
        organizacoes={dados.organizacoesQuaseNoLimite}
        vazio="Nenhuma organização está quase no limite."
      />
      <Lista
        titulo="Perto do limite (70-89%)"
        organizacoes={dados.organizacoesPertoDoLimite}
        vazio="Nenhuma organização está perto do limite."
      />
    </div>
  );
}
