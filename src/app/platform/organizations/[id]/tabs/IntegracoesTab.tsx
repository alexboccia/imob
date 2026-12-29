import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";

type Integracao = {
  id: string;
  provider: string;
  enabled: boolean;
  autoPublish: boolean;
  creci: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

// Fase 151.2 — Integrações: visão somente leitura, Platform Admin não
// edita nada aqui (a configuração é da própria organização, na Central
// de Integrações — Fase 148). feedTokenHash NUNCA é buscado nem exibido
// (ver select em page.tsx) — nenhum segredo chega a esta tela.
export function IntegracoesTab({ integracoes }: { integracoes: Integracao[] }) {
  if (integracoes.length === 0) {
    return (
      <Card>
        <CardContent className="py-6 text-sm text-muted-foreground">
          Esta organização ainda não configurou nenhuma integração com portal externo.
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="space-y-3">
      {integracoes.map((integracao) => {
        const pendente = integracao.enabled && (!integracao.creci || !integracao.contactName || !integracao.contactEmail);
        return (
          <Card key={integracao.id}>
            <CardHeader className="flex flex-row items-center justify-between gap-2">
              <CardTitle className="text-base">{integracao.provider}</CardTitle>
              <div className="flex gap-2">
                {integracao.enabled ? (
                  <Badge className="bg-green-600 text-white">Habilitada</Badge>
                ) : (
                  <Badge variant="secondary">Desabilitada</Badge>
                )}
                {pendente && <Badge variant="destructive">Dados pendentes</Badge>}
              </div>
            </CardHeader>
            <CardContent className="grid grid-cols-1 gap-1 text-sm sm:grid-cols-2">
              <p>
                <span className="text-muted-foreground">Publicação automática: </span>
                {integracao.autoPublish ? "sim" : "não (seleção manual por imóvel)"}
              </p>
              <p>
                <span className="text-muted-foreground">CRECI do responsável: </span>
                {integracao.creci || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">Contato: </span>
                {integracao.contactName || "—"}
              </p>
              <p>
                <span className="text-muted-foreground">E-mail: </span>
                {integracao.contactEmail || "—"}
              </p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
