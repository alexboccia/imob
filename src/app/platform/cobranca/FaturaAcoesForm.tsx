"use client";

import { useActionState } from "react";
import { marcarFaturaPaga, anularFatura } from "./actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { Button } from "@/components/ui/button";

export function MarcarPagaForm({ invoiceId }: { invoiceId: string }) {
  const marcarComId = marcarFaturaPaga.bind(null, invoiceId);
  const [estado, formAction, pendente] = useActionState(marcarComId, ESTADO_INICIAL_ACAO);

  return (
    <div>
      <form action={formAction}>
        <Button type="submit" size="sm" disabled={pendente}>
          {pendente ? "Salvando..." : "Marcar paga"}
        </Button>
      </form>
      {estado.message && !estado.success && <p className="text-xs text-destructive">{estado.message}</p>}
    </div>
  );
}

export function AnularFaturaForm({ invoiceId }: { invoiceId: string }) {
  const anularComId = anularFatura.bind(null, invoiceId);
  const [estado, formAction, pendente] = useActionState(anularComId, ESTADO_INICIAL_ACAO);

  return (
    <div>
      <form action={formAction}>
        <Button type="submit" size="sm" variant="ghost" disabled={pendente}>
          {pendente ? "Anulando..." : "Anular"}
        </Button>
      </form>
      {estado.message && !estado.success && <p className="text-xs text-destructive">{estado.message}</p>}
    </div>
  );
}
