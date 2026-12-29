import Link from "next/link";
import { ExternalLink, Globe, Users, Home } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { RÓTULO_COR_LIMITE, VARIANTE_COR_LIMITE, type OrganizationRow } from "./columns";

// Fase 151.1 — segunda modalidade de visualização pedida no brief
// ("Tabela administrativa" + "Cards de organizações"). Mesmos dados da
// tabela (OrganizationRow), sem nenhuma consulta adicional.
export function CardsOrganizacoes({ linhas }: { linhas: OrganizationRow[] }) {
  if (linhas.length === 0) {
    return (
      <p className="py-10 text-center text-sm text-muted-foreground">
        Nenhuma organization encontrada com os filtros atuais.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
      {linhas.map((linha) => (
        <Card key={linha.id}>
          <CardContent className="space-y-2 py-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <Link href={`/platform/organizations/${linha.id}`} className="font-medium hover:underline">
                  {linha.name}
                </Link>
                <p className="text-xs text-muted-foreground">{linha.slug}</p>
              </div>
              <div className="flex flex-wrap justify-end gap-1">
                {linha.isDemo && <Badge variant="secondary">Demo</Badge>}
                {linha.active ? (
                  <Badge className="bg-green-600 text-white">Ativa</Badge>
                ) : (
                  <Badge variant="destructive">Suspensa</Badge>
                )}
              </div>
            </div>
            <p className="text-sm">{linha.planName}</p>
            {linha.subscriptionStatusLabel && (
              <Badge variant="outline">{linha.subscriptionStatusLabel}</Badge>
            )}
            <div className="flex items-center gap-4 pt-1 text-sm text-muted-foreground">
              <span className="inline-flex items-center gap-1">
                <Users className="h-3.5 w-3.5" /> {linha.membersCount}
              </span>
              <span className="inline-flex items-center gap-1">
                <Home className="h-3.5 w-3.5" /> {linha.propertiesCount}
              </span>
              {linha.temDominioPendente && (
                <span className="inline-flex items-center gap-1 text-amber-600">
                  <Globe className="h-3.5 w-3.5" /> domínio pendente
                </span>
              )}
            </div>
            {linha.corUtilizacaoLimite && (
              <Badge className={VARIANTE_COR_LIMITE[linha.corUtilizacaoLimite]}>
                {RÓTULO_COR_LIMITE[linha.corUtilizacaoLimite]}
              </Badge>
            )}
            <a
              href={linha.siteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground hover:underline"
            >
              <ExternalLink className="h-3 w-3" />
              Ver site
            </a>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
