"use server";

import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  verificarTokenResetPlataforma,
  consumirTokenResetPlataforma,
} from "@/lib/acesso-token";
import { CUSTO_BCRYPT, senhaSchema } from "@/lib/senha";
import { logPlatformActivity } from "@/lib/platform/audit";
import { type ActionState, erroGenerico, erroValidacao } from "@/lib/action-result";

const novaSenhaSchema = z.object({ senha: senhaSchema });

// Mesma lógica de /app/redefinir-senha/[token]/actions.ts — não pede a
// senha antiga, pelo mesmo motivo: quem chegou aqui provou identidade
// com o segredo do e-mail, e exigir a senha antiga de quem a esqueceu
// tornaria a recuperação inútil.
export async function redefinirSenhaPlataforma(
  token: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const resultado = await verificarTokenResetPlataforma(token);
  if (!resultado.valido) {
    return erroGenerico("Este link é inválido, já foi usado ou expirou.");
  }

  const parsed = novaSenhaSchema.safeParse(Object.fromEntries(formData.entries()));
  if (!parsed.success) return erroValidacao(parsed.error);

  const senhaHash = await bcrypt.hash(parsed.data.senha, CUSTO_BCRYPT);
  const agora = new Date();

  const efetivado = await prisma.$transaction(async (tx) => {
    // Consumo primeiro, com guarda atômica — mesma garantia de uso único
    // do fluxo de /app: duas requisições com o mesmo token, só uma casa.
    if (!(await consumirTokenResetPlataforma(tx, resultado.tokenId))) return false;

    await tx.platformOperator.update({
      where: { id: resultado.platformOperatorId },
      data: {
        passwordHash: senhaHash,
        // Derruba qualquer sessão de /platform emitida antes desta
        // troca — ver requirePlatformOperator.
        passwordChangedAt: agora,
      },
    });

    await tx.platformPasswordResetToken.deleteMany({
      where: { platformOperatorId: resultado.platformOperatorId, usedAt: null },
    });

    return true;
  });

  if (!efetivado) {
    return erroGenerico("Este link é inválido, já foi usado ou expirou.");
  }

  // Nenhum e-mail, nenhum token, nenhum hash entra no payload — mesma
  // disciplina de logActivity() no fluxo de /app.
  await logPlatformActivity({
    platformOperatorId: resultado.platformOperatorId,
    action: "PLATFORM_OPERATOR_PASSWORD_RESET_COMPLETED",
    entity: "PlatformOperator",
    entityId: resultado.platformOperatorId,
  });

  redirect("/platform/login?senha=redefinida");
}
