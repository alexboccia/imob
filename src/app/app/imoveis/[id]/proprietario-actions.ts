"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { type ActionState, erroGenerico, sucesso } from "@/lib/action-result";
import {
  vincularProprietarioImovel,
  desvincularProprietarioImovel,
} from "@/lib/validacao-imovel/proprietario";

// Fase 145.1 — mesma autoridade de quem já pode editar a ficha do imóvel
// (ver validacao-actions.ts, mesma justificativa): nenhum papel novo.

function mensagemVinculo(canceladas: number): string {
  return canceladas > 0
    ? `Proprietário vinculado. ${canceladas} solicitação${canceladas > 1 ? "ões" : ""} de validação em aberto do proprietário anterior foi${canceladas > 1 ? "ram" : ""} cancelada${canceladas > 1 ? "s" : ""}.`
    : "Proprietário vinculado.";
}

export async function vincularProprietario(
  imovelId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session) redirect("/app/login");

  const personId = formData.get("personId");
  if (typeof personId !== "string" || personId.trim() === "") {
    return erroGenerico("Selecione uma pessoa para vincular como proprietária.");
  }

  const organizationId = await requireOrganizationId();
  const resultado = await vincularProprietarioImovel({
    organizationId,
    propertyId: imovelId,
    personId,
    actorUserId: session.user.id,
  });
  if (!resultado.ok) return erroGenerico(resultado.erro);

  revalidatePath(`/app/imoveis/${imovelId}`);
  return sucesso(mensagemVinculo(resultado.solicitacoesCanceladas));
}

export async function desvincularProprietario(
  imovelId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: ActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session) redirect("/app/login");

  const organizationId = await requireOrganizationId();
  const resultado = await desvincularProprietarioImovel({
    organizationId,
    propertyId: imovelId,
    actorUserId: session.user.id,
  });
  if (!resultado.ok) return erroGenerico(resultado.erro);

  revalidatePath(`/app/imoveis/${imovelId}`);
  return sucesso(
    resultado.solicitacoesCanceladas > 0
      ? "Vínculo removido. A solicitação de validação em aberto foi cancelada."
      : "Vínculo removido."
  );
}
