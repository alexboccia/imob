"use client";

import { useActionState } from "react";
import { Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ESTADO_INICIAL_ACAO, type ActionState } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";

// Fase 145-B — "Solicitar validação ao proprietário" na ficha do imóvel.
// Botão simples e independente (sem modal de confirmação): a própria
// action já recusa duplicidade e devolve um erro claro via toast quando
// não pode seguir (sem proprietário, sem e-mail, já em aberto) — ver
// src/lib/validacao-imovel/servico.ts.
export function SolicitarValidacaoButton({
  action,
}: {
  action: (prevState: ActionState, formData: FormData) => Promise<ActionState>;
}) {
  const [estado, formAction, pendente] = useActionState(action, ESTADO_INICIAL_ACAO);
  useActionToast(estado, "Solicitação enviada ao proprietário.");

  return (
    <form action={formAction}>
      <Button type="submit" variant="outline" size="sm" disabled={pendente}>
        <Send aria-hidden className="size-4" />
        {pendente ? "Enviando..." : "Solicitar validação ao proprietário"}
      </Button>
    </form>
  );
}
