"use client";

import { useActionState } from "react";
import { marcarDominioNaoAplicavel } from "./onboarding-actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { Button } from "@/components/ui/button";

// Fase 151.4 — "esta organização usa o subdomínio padrão de propósito,
// não vai contratar domínio próprio" (brief, seção 151.4, exemplo
// textual). Só aparece quando ainda não há domínio CUSTOM cadastrado
// (ver DominiosTab/VisaoGeralTab — cadastrado sempre vence).
export function DominioNaoAplicavelForm({
  organizationId,
  naoAplicavel,
}: {
  organizationId: string;
  naoAplicavel: boolean;
}) {
  const marcarComId = marcarDominioNaoAplicavel.bind(null, organizationId);
  const [estado, formAction, pendente] = useActionState(marcarComId, ESTADO_INICIAL_ACAO);
  useActionToast(estado);

  return (
    <form action={formAction}>
      <input type="hidden" name="naoAplicavel" value={(!naoAplicavel).toString()} />
      <Button type="submit" size="sm" variant="outline" disabled={pendente}>
        {pendente
          ? "Salvando..."
          : naoAplicavel
            ? "Domínio voltou a ser aplicável"
            : "Esta organização não vai usar domínio próprio"}
      </Button>
    </form>
  );
}
