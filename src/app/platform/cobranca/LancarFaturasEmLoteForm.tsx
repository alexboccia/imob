"use client";

import { useActionState } from "react";
import { lancarFaturasEmLote } from "./actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { Button } from "@/components/ui/button";

export function LancarFaturasEmLoteForm({ mes }: { mes: string }) {
  const [estado, formAction, pendente] = useActionState(lancarFaturasEmLote, ESTADO_INICIAL_ACAO);

  return (
    <div className="flex items-center gap-3">
      <form action={formAction}>
        <input type="hidden" name="mes" value={mes} />
        <Button type="submit" variant="outline" size="sm" disabled={pendente}>
          {pendente ? "Lançando..." : "Lançar faturas em lote (organizações ativas sem fatura neste mês)"}
        </Button>
      </form>
      {estado.message && (
        <span className={estado.success ? "text-sm text-green-600" : "text-sm text-destructive"}>{estado.message}</span>
      )}
    </div>
  );
}
