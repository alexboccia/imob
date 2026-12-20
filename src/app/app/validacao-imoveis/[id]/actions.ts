"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { temPapel, PAPEIS_GESTAO_CATALOGOS } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { revisarValidacao, type ConflitoCampo } from "@/lib/validacao-imovel/aprovacao";

export type ResultadoRevisaoAction =
  | { ok: true }
  | { ok: false; erro: string; conflitos?: ConflitoCampo[] };

async function autorizar() {
  const session = await auth();
  if (!session) redirect("/app/login");
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CATALOGOS)) {
    return { autorizado: false as const };
  }
  return { autorizado: true as const, session };
}

export async function aprovarIntegralmente(requestId: string): Promise<ResultadoRevisaoAction> {
  const auth1 = await autorizar();
  if (!auth1.autorizado) return { ok: false, erro: "Você não tem permissão para revisar." };
  const organizationId = await requireOrganizationId();
  const resultado = await revisarValidacao({
    organizationId,
    requestId,
    actorUserId: auth1.session.user.id,
    actorMemberId: auth1.session.user.organizationMemberId ?? null,
    acao: { tipo: "aprovar_tudo" },
  });
  revalidatePath("/app/validacao-imoveis");
  revalidatePath(`/app/validacao-imoveis/${requestId}`);
  if (!resultado.ok) return resultado;
  return { ok: true };
}

export async function aprovarParcialmente(
  requestId: string,
  campos: string[]
): Promise<ResultadoRevisaoAction> {
  const auth1 = await autorizar();
  if (!auth1.autorizado) return { ok: false, erro: "Você não tem permissão para revisar." };
  const organizationId = await requireOrganizationId();
  const resultado = await revisarValidacao({
    organizationId,
    requestId,
    actorUserId: auth1.session.user.id,
    actorMemberId: auth1.session.user.organizationMemberId ?? null,
    acao: { tipo: "aprovar_parcial", campos },
  });
  revalidatePath("/app/validacao-imoveis");
  revalidatePath(`/app/validacao-imoveis/${requestId}`);
  if (!resultado.ok) return resultado;
  return { ok: true };
}

export async function rejeitarComJustificativa(
  requestId: string,
  justificativa: string
): Promise<ResultadoRevisaoAction> {
  const auth1 = await autorizar();
  if (!auth1.autorizado) return { ok: false, erro: "Você não tem permissão para revisar." };
  if (!justificativa.trim()) return { ok: false, erro: "Informe a justificativa da rejeição." };
  const organizationId = await requireOrganizationId();
  const resultado = await revisarValidacao({
    organizationId,
    requestId,
    actorUserId: auth1.session.user.id,
    actorMemberId: auth1.session.user.organizationMemberId ?? null,
    acao: { tipo: "rejeitar", justificativa: justificativa.trim() },
  });
  revalidatePath("/app/validacao-imoveis");
  revalidatePath(`/app/validacao-imoveis/${requestId}`);
  if (!resultado.ok) return resultado;
  return { ok: true };
}

export async function confirmarSemAlteracao(requestId: string): Promise<ResultadoRevisaoAction> {
  const auth1 = await autorizar();
  if (!auth1.autorizado) return { ok: false, erro: "Você não tem permissão para revisar." };
  const organizationId = await requireOrganizationId();
  const resultado = await revisarValidacao({
    organizationId,
    requestId,
    actorUserId: auth1.session.user.id,
    actorMemberId: auth1.session.user.organizationMemberId ?? null,
    acao: { tipo: "confirmar_sem_alteracao" },
  });
  revalidatePath("/app/validacao-imoveis");
  revalidatePath(`/app/validacao-imoveis/${requestId}`);
  if (!resultado.ok) return resultado;
  return { ok: true };
}
