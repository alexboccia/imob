import { describe, test, expect, afterEach, vi } from "vitest";

vi.mock("@/lib/platform/auth", () => ({ auth: vi.fn() }));
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));

// O e-mail é MOCKADO, nunca o Resend real — mesmo motivo do teste de
// /app/recuperar-senha: é o único jeito de ver o token bruto, que existe
// apenas no link enviado (o banco guarda só o hash).
const emailsEnviados: { para: string; link: string }[] = [];
vi.mock("@/lib/email", () => ({
  enviarEmailRecuperacaoSenha: vi.fn(async ({ para, linkRedefinicao }) => {
    emailsEnviados.push({ para, link: linkRedefinicao });
    return { enviado: true };
  }),
}));

import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";
import { hashToken } from "@/lib/acesso-token";
import { pedirRecuperacaoSenhaPlataforma } from "@/app/platform/recuperar-senha/actions";
import { redefinirSenhaPlataforma } from "@/app/platform/redefinir-senha/[token]/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";

// =======================================================================
// Recuperação de senha de PlatformOperator — contra o banco
// =======================================================================

const operadoresAvulsos: string[] = [];

afterEach(async () => {
  emailsEnviados.length = 0;
  while (operadoresAvulsos.length) {
    const id = operadoresAvulsos.pop()!;
    await prisma.platformPasswordResetToken.deleteMany({ where: { platformOperatorId: id } });
    await destruirPlatformOperator(id);
  }
});

function formData(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [k, v] of Object.entries(campos)) fd.set(k, v);
  return fd;
}

function tokenDoLink(link: string): string {
  return link.split("/").pop()!;
}

async function novoOperador() {
  const operador = await criarPlatformOperator();
  operadoresAvulsos.push(operador.id);
  return operador;
}

describe("pedido de recuperação (plataforma)", () => {
  test("e-mail cadastrado gera token e envia link", async () => {
    const operador = await novoOperador();

    const estado = await pedirRecuperacaoSenhaPlataforma(
      { enviado: false },
      formData({ email: operador.email })
    );

    expect(estado).toEqual({ enviado: true });
    expect(emailsEnviados).toHaveLength(1);
    expect(emailsEnviados[0].para).toBe(operador.email);

    const tokens = await prisma.platformPasswordResetToken.findMany({
      where: { platformOperatorId: operador.id },
    });
    expect(tokens).toHaveLength(1);
  });

  test("e-mail inexistente devolve EXATAMENTE a mesma resposta, sem criar nem enviar nada", async () => {
    const estado = await pedirRecuperacaoSenhaPlataforma(
      { enviado: false },
      formData({ email: "nao-existe-em-lugar-nenhum@e2e.test" })
    );

    expect(estado).toEqual({ enviado: true });
    expect(emailsEnviados).toHaveLength(0);
  });

  test("operador DESATIVADO não recebe recuperação — e é indistinguível de fora", async () => {
    const operador = await novoOperador();
    await prisma.platformOperator.update({ where: { id: operador.id }, data: { active: false } });

    const estado = await pedirRecuperacaoSenhaPlataforma(
      { enviado: false },
      formData({ email: operador.email })
    );

    expect(estado).toEqual({ enviado: true });
    expect(emailsEnviados).toHaveLength(0);
    expect(
      await prisma.platformPasswordResetToken.count({ where: { platformOperatorId: operador.id } })
    ).toBe(0);
  });

  test("o token bruto NUNCA está no banco — só o sha256 dele", async () => {
    const operador = await novoOperador();
    await pedirRecuperacaoSenhaPlataforma({ enviado: false }, formData({ email: operador.email }));

    const bruto = tokenDoLink(emailsEnviados[0].link);
    const registro = await prisma.platformPasswordResetToken.findFirstOrThrow({
      where: { platformOperatorId: operador.id },
    });

    expect(registro.tokenHash).toBe(hashToken(bruto));
    expect(registro.tokenHash).not.toBe(bruto);
    expect(JSON.stringify(registro)).not.toContain(bruto);
  });

  test("pedir de novo invalida o pedido anterior: nunca dois links vivos", async () => {
    const operador = await novoOperador();

    await pedirRecuperacaoSenhaPlataforma({ enviado: false }, formData({ email: operador.email }));
    const primeiro = tokenDoLink(emailsEnviados[0].link);
    await pedirRecuperacaoSenhaPlataforma({ enviado: false }, formData({ email: operador.email }));

    expect(
      await prisma.platformPasswordResetToken.count({ where: { platformOperatorId: operador.id } })
    ).toBe(1);
    const estado = await redefinirSenhaPlataforma(
      primeiro,
      ESTADO_INICIAL_ACAO,
      formData({ senha: "nova-senha-123" })
    );
    expect(estado.success).toBe(false);
  });
});

describe("redefinição de senha (plataforma)", () => {
  async function comTokenValido() {
    const operador = await novoOperador();
    await pedirRecuperacaoSenhaPlataforma({ enviado: false }, formData({ email: operador.email }));
    return { operador, token: tokenDoLink(emailsEnviados[0].link) };
  }

  // redefinirSenhaPlataforma termina em redirect(), que o Next implementa
  // lançando. Capturar aqui mantém o teste falando do efeito no banco.
  async function redefinir(token: string, senha: string) {
    try {
      return await redefinirSenhaPlataforma(token, ESTADO_INICIAL_ACAO, formData({ senha }));
    } catch (erro) {
      if (erro && typeof erro === "object" && "digest" in erro) return { success: true };
      throw erro;
    }
  }

  test("a senha nova funciona e a antiga deixa de funcionar", async () => {
    const { operador, token } = await comTokenValido();

    await redefinir(token, "senha-nova-456");

    const depois = await prisma.platformOperator.findUniqueOrThrow({ where: { id: operador.id } });
    expect(await bcrypt.compare("senha-nova-456", depois.passwordHash)).toBe(true);
    expect(await bcrypt.compare("senha-de-teste-123", depois.passwordHash)).toBe(false);
    // O marco temporal é o que derruba sessões emitidas antes da troca
    // (ver requirePlatformOperator).
    expect(depois.passwordChangedAt).not.toBeNull();
  });

  test("token usado não vale duas vezes — replay falha", async () => {
    const { operador, token } = await comTokenValido();
    await redefinir(token, "primeira-nova-123");

    const segunda = await redefinirSenhaPlataforma(
      token,
      ESTADO_INICIAL_ACAO,
      formData({ senha: "segunda-nova-123" })
    );

    expect(segunda.success).toBe(false);
    const depois = await prisma.platformOperator.findUniqueOrThrow({ where: { id: operador.id } });
    expect(await bcrypt.compare("primeira-nova-123", depois.passwordHash)).toBe(true);
  });

  test("token expirado é recusado", async () => {
    const { token } = await comTokenValido();
    await prisma.platformPasswordResetToken.updateMany({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const estado = await redefinirSenhaPlataforma(
      token,
      ESTADO_INICIAL_ACAO,
      formData({ senha: "nova-senha-123" })
    );
    expect(estado.success).toBe(false);
  });

  test("token inexistente é recusado com a MESMA mensagem de expirado", async () => {
    const { token } = await comTokenValido();
    await prisma.platformPasswordResetToken.updateMany({
      where: { tokenHash: hashToken(token) },
      data: { expiresAt: new Date(Date.now() - 1000) },
    });

    const expirado = await redefinirSenhaPlataforma(
      token,
      ESTADO_INICIAL_ACAO,
      formData({ senha: "nova-senha-123" })
    );
    const inexistente = await redefinirSenhaPlataforma(
      "token-que-nunca-existiu",
      ESTADO_INICIAL_ACAO,
      formData({ senha: "nova-senha-123" })
    );

    expect(inexistente.message).toBe(expirado.message);
  });

  test("senha curta demais é recusada e o token continua utilizável", async () => {
    const { operador, token } = await comTokenValido();

    const estado = await redefinirSenhaPlataforma(
      token,
      ESTADO_INICIAL_ACAO,
      formData({ senha: "abc" })
    );
    expect(estado.success).toBe(false);

    const registro = await prisma.platformPasswordResetToken.findFirstOrThrow({
      where: { platformOperatorId: operador.id },
    });
    expect(registro.usedAt).toBeNull();
    await redefinir(token, "agora-vale-123");
    const depois = await prisma.platformOperator.findUniqueOrThrow({ where: { id: operador.id } });
    expect(await bcrypt.compare("agora-vale-123", depois.passwordHash)).toBe(true);
  });

  test("a trilha registra a troca sem e-mail, senha, hash ou token", async () => {
    const { operador, token } = await comTokenValido();
    await redefinir(token, "auditada-123");

    const log = await prisma.platformAuditLog.findFirstOrThrow({
      where: {
        platformOperatorId: operador.id,
        action: "PLATFORM_OPERATOR_PASSWORD_RESET_COMPLETED",
      },
    });
    expect(log.entityId).toBe(operador.id);
    const serializado = JSON.stringify(log);
    expect(serializado).not.toContain(operador.email);
    expect(serializado).not.toContain(token);
    expect(serializado).not.toContain("auditada-123");
  });
});
