"use client";

import { useActionState } from "react";
import { Share2 } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { EstadoVazio } from "@/components/admin/ui/EstadoVazio";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { obterProvedor } from "@/lib/integracoes/provedores";
import { selecionarPortal, retirarPortal } from "@/app/app/imoveis/[id]/portais-actions";
import type { StatusPortalImovel } from "@/app/app/imoveis/[id]/portais-actions";

const RÓTULO_STATUS: Record<StatusPortalImovel["status"], { texto: string; variante: "default" | "secondary" | "outline" | "destructive" }> = {
  NAO_SELECIONADO: { texto: "Não selecionado", variante: "outline" },
  SELECTED: { texto: "Selecionado, aguardando próximo feed", variante: "secondary" },
  EXPORTED: { texto: "Exportado no feed", variante: "default" },
  PENDING: { texto: "Pendente", variante: "destructive" },
  WITHDRAWN: { texto: "Retirado", variante: "outline" },
};

function LinhaPortal({ propertyId, item }: { propertyId: string; item: StatusPortalImovel }) {
  const provedor = obterProvedor(item.provider);
  const [estadoSelecionar, acaoSelecionar, pendenteSelecionar] = useActionState(
    selecionarPortal.bind(null, propertyId, item.provider),
    ESTADO_INICIAL_ACAO
  );
  const [estadoRetirar, acaoRetirar, pendenteRetirar] = useActionState(
    retirarPortal.bind(null, propertyId, item.provider),
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoSelecionar);
  useActionToast(estadoRetirar);

  const rotulo = RÓTULO_STATUS[item.status];
  // Em modo automático não existe seleção manual pra fazer — o imóvel
  // entra ou sai do feed sozinho, conforme elegibilidade.
  const mostrarAcoesManuais = !item.autoPublish;
  const podeSelecionar = item.status === "NAO_SELECIONADO" || item.status === "WITHDRAWN";
  const podeRetirar = item.status === "SELECTED" || item.status === "EXPORTED" || item.status === "PENDING";

  return (
    <div className="min-w-0 space-y-2 rounded-lg border p-3">
      <div className="flex min-w-0 flex-wrap items-center justify-between gap-2">
        <div className="min-w-0">
          <p className="min-w-0 break-words font-medium">{provedor.nome}</p>
          {item.autoPublish && (
            <p className="text-xs text-muted-foreground">Publicação automática ativada</p>
          )}
        </div>
        <Badge variant={item.elegivel ? rotulo.variante : "destructive"}>
          {item.elegivel ? rotulo.texto : "Pendência de cadastro"}
        </Badge>
      </div>

      {!item.elegivel && (
        <p className="text-xs text-muted-foreground">
          Falta: {item.camposPendentes.join(", ")}.
        </p>
      )}
      {item.lastError && item.status === "PENDING" && (
        <p className="text-xs text-destructive">{item.lastError}</p>
      )}

      {mostrarAcoesManuais && (
        <div className="flex gap-2">
          {podeSelecionar && (
            <form action={acaoSelecionar}>
              <Button type="submit" size="sm" variant="outline" disabled={pendenteSelecionar}>
                Selecionar
              </Button>
            </form>
          )}
          {podeRetirar && (
            <form action={acaoRetirar}>
              <Button type="submit" size="sm" variant="ghost" disabled={pendenteRetirar}>
                Retirar
              </Button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}

export function PortaisImovelCard({
  propertyId,
  portais,
}: {
  propertyId: string;
  portais: StatusPortalImovel[];
}) {
  if (portais.length === 0) {
    return (
      <Card>
        <CardContent>
          <EstadoVazio
            icone={Share2}
            titulo="Nenhum portal habilitado"
            descricao="Habilite um portal em Configurações → Integrações para divulgar este imóvel automaticamente."
          />
        </CardContent>
      </Card>
    );
  }

  return (
    <Card>
      <CardContent className="space-y-3">
        {portais.map((item) => (
          <LinhaPortal key={item.provider} propertyId={propertyId} item={item} />
        ))}
      </CardContent>
    </Card>
  );
}
