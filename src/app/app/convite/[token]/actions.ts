"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { verificarConvite, consumirConvite } from "@/lib/acesso-token";
import { CUSTO_BCRYPT, senhaSchema } from "@/lib/senha";
import { logActivity } from "@/lib/activity-log";
import { type ActionState, erroGenerico, erroValidacao } from "@/lib/action-result";
import { verificarLimiteUsuarios, LimiteDoPlanoError } from "@/lib/entitlements";

const definirSenhaSchema = z.object({ senha: senhaSchema });

// Aceitação de convite (Fase 25 — antes, só do primeiro OWNER).
//
// Dois caminhos, decididos pelo estado da IDENTIDADE, não do vínculo:
//
//   User.active === false  -> nunca ativou nenhuma conta: define senha.
//   User.active === true   -> já tem credencial própria (é membro de
//                             outra organização): apenas ACEITA o
//                             vínculo. Obrigá-lo a criar uma senha nova
//                             para entrar numa segunda imobiliária seria
//                             confundir identidade com autorização — e
//                             ainda daria a quem convida o poder de
//                             forçar troca de senha alheia.
export async function definirSenhaConvite(
  token: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  // Reverifica no SERVIDOR (não confia na checagem já feita em
  // page.tsx) — uma Server Action pode em tese ser chamada fora do
  // fluxo normal da página. Mesma mensagem genérica para inexistente,
  // expirado ou já usado.
  const resultado = await verificarConvite(token);
  if (!resultado.valido) return erroGenerico("Convite inválido ou expirado.");

  const usuario = await prisma.user.findUnique({
    where: { id: resultado.userId },
    select: { active: true },
  });
  if (!usuario) return erroGenerico("Convite inválido ou expirado.");

  // Só exige e só aceita senha quem ainda não tem identidade ativa.
  let senhaHash: string | null = null;
  if (!usuario.active) {
    const parsed = definirSenhaSchema.safeParse(Object.fromEntries(formData.entries()));
    if (!parsed.success) return erroValidacao(parsed.error);
    senhaHash = await bcrypt.hash(parsed.data.senha, CUSTO_BCRYPT);
  }

  // Fase 126 (achado da Fase 124, AUD de limite de usuários) —
  // verificarLimiteUsuarios era checado só na CRIAÇÃO do convite
  // (convidarUsuario), que nunca eleva a contagem de ACTIVE que a
  // própria checagem lê. Aceitar o convite é o passo que DE FATO eleva
  // essa contagem, e nunca era revalidado aqui — uma organização podia
  // terminar com mais usuários ativos do que o plano permite, só pela
  // sequência normal convite→aceite, sem nenhuma concorrência
  // envolvida. Corrigido aplicando a MESMA regra já existente (nunca
  // uma regra nova) no momento em que ela de fato passa a valer: dentro
  // da transação, depois do token confirmado válido, antes de ativar o
  // vínculo. LANÇAR (não só devolver false) é obrigatório aqui — o
  // callback do $transaction só reverte com uma exceção; devolver false
  // sem lançar comitaria o consumirConvite acima mesmo assim, queimando
  // o token de um convite que não foi de fato ativado.

  // Tudo numa transaction, com o CONSUMO DO TOKEN como primeira
  // operação: se duas requisições chegarem juntas, só uma casa a guarda
  // `usedAt: null` e a outra sai sem efeito nenhum.
  let efetivado: boolean;
  try {
    efetivado = await prisma.$transaction(async (tx) => {
      if (!(await consumirConvite(tx, resultado.tokenId))) return false;

      await verificarLimiteUsuarios(resultado.organizationId);

      if (senhaHash) {
        await tx.user.update({
          where: { id: resultado.userId },
          data: { passwordHash: senhaHash, active: true, passwordChangedAt: new Date() },
        });
      }
      // updateMany, não update: a chave natural aqui é (organização,
      // usuário), e o vínculo só é ativado se ainda existir — um admin
      // que revogou o convite no meio do caminho não é sobrescrito.
      await tx.organizationMember.updateMany({
        where: {
          organizationId: resultado.organizationId,
          userId: resultado.userId,
          status: "INVITED",
        },
        data: { status: "ACTIVE" },
      });
      return true;
    });
  } catch (erro) {
    if (erro instanceof LimiteDoPlanoError) {
      // Transação revertida inteira pelo throw — o token segue válido,
      // não usado. A pessoa convidada pode tentar de novo depois.
      return erroGenerico(
        "Não foi possível ativar seu acesso agora: a organização atingiu o limite de usuários do plano. " +
          "Entre em contato com o administrador da imobiliária — o convite continua válido."
      );
    }
    throw erro;
  }

  if (!efetivado) return erroGenerico("Convite inválido ou expirado.");

  // Trilha sem PII: ids, nunca e-mail ou nome.
  await logActivity({
    organizationId: resultado.organizationId,
    userId: resultado.userId,
    entity: "OrganizationMember",
    action: "member_invite_accepted",
  });

  redirect("/app/login?convite=ativado");
}
