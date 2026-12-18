"use client";

import { useEffect } from "react";
import { toast } from "sonner";
import type { ActionState } from "@/lib/action-result";

// Centraliza o toast de confirmação pros formulários que usam
// useActionState + ActionState (ver src/lib/action-result.ts) — em vez de
// duplicar o mesmo useEffect+toast em cada form (padrão já repetido em
// CaracteristicaLinha.tsx e TipoImovelLinha.tsx, só que lá apenas pro erro).
//
// Dispara em QUALQUER mudança de `estado` com mensagem: sucesso usa o
// toast verde de destaque (ver src/components/ui/sonner.tsx), erro usa o
// toast padrão. Não dispara no estado inicial (ESTADO_INICIAL_ACAO não tem
// message nem success), nem quando a Server Action não retorna mensagem
// nenhuma (ex: ações read-only que reaproveitam o mesmo estado).
export function useActionToast(
  estado: ActionState,
  mensagemSucessoPadrao = "Alterações salvas com sucesso."
) {
  useEffect(() => {
    if (!estado.message && !estado.success) return;
    if (estado.success) {
      toast.success(estado.message ?? mensagemSucessoPadrao);
    } else if (estado.message) {
      toast.error(estado.message);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estado]);
}
