"use client";

import { useActionState } from "react";
import { marcarEtapaOnboarding } from "./onboarding-actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { Button } from "@/components/ui/button";

// Fase 151.4 — form mínimo pra marcar/reabrir uma das 2 etapas
// genuinamente manuais do onboarding (treinamento do cliente,
// implantação concluída). Mesmo padrão de useActionState + ActionState
// + useActionToast já estabelecido no resto do Platform Admin.
export function EtapaOnboardingForm({
  organizationId,
  chave,
  concluida,
  observacoesAtuais,
}: {
  organizationId: string;
  chave: "treinamento_cliente" | "implantacao_concluida";
  concluida: boolean;
  observacoesAtuais: string | null;
}) {
  const marcarComId = marcarEtapaOnboarding.bind(null, organizationId);
  const [estado, formAction, pendente] = useActionState(marcarComId, ESTADO_INICIAL_ACAO);
  useActionToast(estado);

  return (
    <form action={formAction} className="flex flex-wrap items-start gap-2">
      <input type="hidden" name="chave" value={chave} />
      <input type="hidden" name="concluir" value={(!concluida).toString()} />
      <textarea
        name="observacoes"
        defaultValue={observacoesAtuais ?? ""}
        placeholder="Observações (opcional)"
        rows={1}
        className="h-8 min-w-[12rem] flex-1 rounded-lg border border-input bg-transparent px-2.5 py-1.5 text-sm"
      />
      <Button type="submit" size="sm" variant={concluida ? "outline" : "default"} disabled={pendente}>
        {pendente ? "Salvando..." : concluida ? "Reabrir" : "Marcar como concluída"}
      </Button>
    </form>
  );
}
