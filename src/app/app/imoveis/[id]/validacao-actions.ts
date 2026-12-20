"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { type ActionState, erroGenerico, sucesso } from "@/lib/action-result";
import { solicitarValidacaoManual } from "@/lib/validacao-imovel/servico";

// Fase 145-B — "Solicitar validação ao proprietário" na ficha do
// imóvel. Arquivo PRÓPRIO (não dentro de imoveis/actions.ts, já grande):
// esta ação não edita o imóvel, só inicia um fluxo de outro domínio.
//
// Sem papel especial exigido além de sessão válida na organização: é a
// mesma autoridade de quem já pode ver/editar a ficha do imóvel — a
// Fase 145 não introduz uma permissão nova.
export async function solicitarValidacaoAoProprietario(
  imovelId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: ActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session) redirect("/app/login");

  const organizationId = await requireOrganizationId();
  const resultado = await solicitarValidacaoManual({
    organizationId,
    propertyId: imovelId,
    actorUserId: session.user.id,
  });

  if (!resultado.ok) return erroGenerico(resultado.erro);

  revalidatePath(`/app/imoveis/${imovelId}`);
  revalidatePath("/app/validacao-imoveis");

  const base =
    resultado.imoveisIncluidos > 1
      ? `Solicitação enviada ao proprietário, incluindo ${resultado.imoveisIncluidos} imóveis.`
      : "Solicitação enviada ao proprietário.";

  // Fase 145.1 — só presente pra organização Demo (a Demo nunca envia
  // e-mail real, ver enviarEmailValidacaoImovel): link de simulação, pra
  // demonstrar o restante do fluxo (resposta do proprietário, aprovação)
  // sem precisar de uma caixa de e-mail de verdade.
  return sucesso(
    resultado.linkSimulacaoDemo
      ? `${base} [Demo] Link de simulação (copie e abra numa aba anônima): ${resultado.linkSimulacaoDemo}`
      : base
  );
}
