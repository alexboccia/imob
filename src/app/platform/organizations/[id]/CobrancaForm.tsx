"use client";

import { useActionState } from "react";
import { atualizarCobranca } from "./actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

type StatusAssinatura = "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED";

const LABEL_STATUS: Record<StatusAssinatura, string> = {
  TRIALING: "Período de avaliação",
  ACTIVE: "Assinatura ativa",
  PAST_DUE: "Pagamento pendente",
  CANCELED: "Assinatura encerrada",
};

// Datas chegam como "YYYY-MM-DD" (formato de <input type="date">) a
// partir de um ISO vindo do servidor — corta a parte de hora, nunca
// reformata com Date (evitaria problema de fuso deslocando o dia).
function paraInputDate(iso: string | null): string {
  return iso ? iso.slice(0, 10) : "";
}

export function CobrancaForm({
  organizationId,
  statusAtual,
  dataInicioISO,
  dataProximaCobrancaISO,
  cancelarAoFimDoPeriodo,
}: {
  organizationId: string;
  statusAtual: StatusAssinatura;
  dataInicioISO: string | null;
  dataProximaCobrancaISO: string | null;
  cancelarAoFimDoPeriodo: boolean;
}) {
  const atualizarComId = atualizarCobranca.bind(null, organizationId);
  const [estado, formAction, pendente] = useActionState(atualizarComId, ESTADO_INICIAL_ACAO);

  return (
    // key: remonta o form (e os defaultValue não-controlados abaixo) toda
    // vez que o servidor manda um estado novo após salvar — mesmo
    // racional do OverridesForm/CampoOverride, nunca useEffect.
    <form
      key={`${statusAtual}-${dataInicioISO}-${dataProximaCobrancaISO}-${cancelarAoFimDoPeriodo}`}
      action={formAction}
      className="space-y-4"
    >
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="space-y-1">
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            name="status"
            defaultValue={statusAtual}
            className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm"
          >
            {(Object.keys(LABEL_STATUS) as StatusAssinatura[]).map((status) => (
              <option key={status} value={status}>
                {LABEL_STATUS[status]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1">
          <Label htmlFor="dataInicio">Início da assinatura</Label>
          <Input
            id="dataInicio"
            name="dataInicio"
            type="date"
            defaultValue={paraInputDate(dataInicioISO)}
            required
          />
        </div>

        <div className="space-y-1">
          <Label htmlFor="dataProximaCobranca">Próxima cobrança</Label>
          <Input
            id="dataProximaCobranca"
            name="dataProximaCobranca"
            type="date"
            defaultValue={paraInputDate(dataProximaCobrancaISO)}
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm">
        <input
          type="checkbox"
          name="cancelarAoFimDoPeriodo"
          defaultChecked={cancelarAoFimDoPeriodo}
          className="h-4 w-4 rounded border-input"
        />
        Cancelar ao final do período atual (não renovar)
      </label>

      <div className="flex items-center gap-3">
        <Button type="submit" size="sm" disabled={pendente}>
          {pendente ? "Salvando..." : "Salvar cobrança"}
        </Button>
        {estado.message && (
          <span className={estado.success ? "text-sm text-green-600" : "text-sm text-destructive"}>
            {estado.message}
          </span>
        )}
      </div>
    </form>
  );
}
