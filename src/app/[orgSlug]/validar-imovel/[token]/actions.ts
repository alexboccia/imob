"use server";

import {
  responderValidacaoProprietario,
  type ItemResposta,
} from "@/lib/validacao-imovel/resposta";

export type SubmissaoValidacao = {
  organizationId: string;
  token: string;
  respostas: ItemResposta[];
};

export async function enviarRespostaValidacao(
  submissao: SubmissaoValidacao
): Promise<{ ok: boolean; erro?: string }> {
  const resultado = await responderValidacaoProprietario({
    token: submissao.token,
    organizationIdEsperado: submissao.organizationId,
    respostas: submissao.respostas,
  });
  if (!resultado.ok) return { ok: false, erro: resultado.erro };
  return { ok: true };
}
