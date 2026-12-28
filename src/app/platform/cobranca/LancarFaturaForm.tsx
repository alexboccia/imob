"use client";

import { useActionState } from "react";
import { lancarFatura } from "./actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

export function LancarFaturaForm({
  organizationId,
  mes,
  valorSugeridoReais,
}: {
  organizationId: string;
  mes: string;
  valorSugeridoReais: string;
}) {
  const lancarComId = lancarFatura.bind(null, organizationId);
  const [estado, formAction, pendente] = useActionState(lancarComId, ESTADO_INICIAL_ACAO);

  return (
    <div className="space-y-1">
      <form action={formAction} className="flex items-center gap-2">
        <input type="hidden" name="mes" value={mes} />
        <Input
          name="valor"
          defaultValue={valorSugeridoReais}
          placeholder="Valor"
          className="h-8 w-24"
        />
        <Button type="submit" size="sm" variant="outline" disabled={pendente}>
          {pendente ? "Lançando..." : "Lançar fatura"}
        </Button>
      </form>
      {estado.message && (
        <p className={estado.success ? "text-xs text-green-600" : "text-xs text-destructive"}>{estado.message}</p>
      )}
    </div>
  );
}
