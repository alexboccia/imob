"use server";

import { headers } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { obterIpCliente } from "@/lib/client-ip";
import { obterKvStore } from "@/lib/kv-store";
import { normalizarEmail, verificarLimiteRecuperacaoSenhaPlataforma } from "@/lib/rate-limit";
import {
  gerarTokenAcesso,
  hashToken,
  expiracaoReset,
  linkRedefinicaoPlataforma,
} from "@/lib/acesso-token";
import { enviarEmailRecuperacaoSenha } from "@/lib/email";

// =======================================================================
// Pedir recuperação de senha de PlatformOperator
// =======================================================================
// Mesma regra do /app/recuperar-senha (Fase 25), e pelo mesmo motivo: A
// RESPOSTA PÚBLICA É SEMPRE A MESMA. E-mail cadastrado, inexistente ou
// desativado, envio que falhou, limite de abuso atingido — tudo devolve
// o mesmo texto. Diferente aqui só seria um oráculo que revela quem é
// (ou foi) da equipe Syntaks, que é informação sensível por si só.
export type EstadoRecuperacaoPlataforma = { enviado: boolean };

const emailSchema = z.string().email();

export async function pedirRecuperacaoSenhaPlataforma(
  _prevState: EstadoRecuperacaoPlataforma,
  formData: FormData
): Promise<EstadoRecuperacaoPlataforma> {
  const bruto = formData.get("email");
  const email = typeof bruto === "string" ? normalizarEmail(bruto) : null;

  const emailValido = email && emailSchema.safeParse(email).success ? email : null;

  const store = obterKvStore();
  if (store) {
    const ip = obterIpCliente(await headers());
    const limite = await verificarLimiteRecuperacaoSenhaPlataforma(store, {
      ip,
      emailNormalizado: emailValido,
    });
    if (!limite.permitido) return { enviado: true };
  }

  if (emailValido) await criarEEnviarRecuperacaoPlataforma(emailValido);

  return { enviado: true };
}

async function criarEEnviarRecuperacaoPlataforma(email: string): Promise<void> {
  const operador = await prisma.platformOperator.findUnique({
    where: { email },
    select: { id: true, active: true, email: true },
  });

  // Desativado (ex-funcionário) não tem senha a recuperar — e de fora é
  // indistinguível de e-mail inexistente.
  if (!operador || !operador.active) return;

  const token = gerarTokenAcesso();

  await prisma.$transaction(async (tx) => {
    // Mesmo lock de linha do fluxo de /app, pelo mesmo motivo: dois
    // pedidos simultâneos nunca deixam dois links vivos.
    await tx.$queryRaw`SELECT id FROM platform_operators WHERE id = ${operador.id} FOR UPDATE`;
    await tx.platformPasswordResetToken.deleteMany({
      where: { platformOperatorId: operador.id, usedAt: null },
    });
    await tx.platformPasswordResetToken.create({
      data: {
        platformOperatorId: operador.id,
        tokenHash: hashToken(token),
        expiresAt: expiracaoReset(),
      },
    });
  });

  // Fora da transaction, mesmo motivo do fluxo de /app: nenhuma conexão
  // do pool presa esperando rede de terceiro.
  await enviarEmailRecuperacaoSenha({
    para: operador.email,
    linkRedefinicao: linkRedefinicaoPlataforma(token),
  });
}
