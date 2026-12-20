import { describe, test, expect, afterEach } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";
import {
  gerarTokenValidacao,
  hashTokenValidacao,
  verificarTokenValidacao,
  consumirTokenValidacao,
} from "@/lib/validacao-imovel/token";
import { responderValidacaoProprietario } from "@/lib/validacao-imovel/resposta";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function criarLoteComToken(opcoes: {
  organizationId: string;
  ownerId: string;
  propertyId: string;
  expiresAt?: Date;
  snapshotDados?: Record<string, unknown>;
}) {
  const token = gerarTokenValidacao();
  const batch = await prisma.propertyValidationBatch.create({
    data: {
      organizationId: opcoes.organizationId,
      ownerId: opcoes.ownerId,
      origin: "MANUAL",
      tokenHash: hashTokenValidacao(token),
      expiresAt: opcoes.expiresAt ?? new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
      sentAt: new Date(),
    },
  });
  const request = await prisma.propertyValidationRequest.create({
    data: {
      organizationId: opcoes.organizationId,
      batchId: batch.id,
      propertyId: opcoes.propertyId,
      status: "AGUARDANDO_PROPRIETARIO",
      snapshotDados: (opcoes.snapshotDados ?? { price: 500000 }) as Prisma.InputJsonValue,
    },
  });
  return { token, batchId: batch.id, requestId: request.id };
}

describe("Fase 145 — segurança do token e resposta do proprietário (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function cenarioComImovelEDono() {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Proprietário",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovel = await criarImovel({ organizationId: cenario.organization.id, price: 500000 });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: dono.id },
    });
    return { cenario, dono, imovel };
  }

  test("token inexistente é recusado", async () => {
    const resultado = await verificarTokenValidacao("token-que-nunca-existiu");
    expect(resultado.valido).toBe(false);
  });

  test("token expirado é recusado", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      expiresAt: new Date(Date.now() - 1000),
    });

    const resultado = await verificarTokenValidacao(token);
    expect(resultado.valido).toBe(false);
  });

  test("token já usado (usedAt preenchido) é recusado", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token, batchId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });
    await prisma.propertyValidationBatch.update({
      where: { id: batchId },
      data: { usedAt: new Date() },
    });

    const resultado = await verificarTokenValidacao(token);
    expect(resultado.valido).toBe(false);
  });

  test("token revogado (usedAt setado manualmente) tem o mesmo efeito de usado", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token, batchId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });
    // "Revogar" é, na prática, marcar usedAt — não existe um campo de
    // revogação separado; o efeito observável (token para de funcionar)
    // é o que este teste prova.
    await prisma.propertyValidationBatch.update({
      where: { id: batchId },
      data: { usedAt: new Date() },
    });
    const resultado = await verificarTokenValidacao(token);
    expect(resultado.valido).toBe(false);
  });

  test("token válido resolve a organização e o proprietário corretos", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });

    const resultado = await verificarTokenValidacao(token);
    expect(resultado.valido).toBe(true);
    if (!resultado.valido) throw new Error("unreachable");
    expect(resultado.organizationId).toBe(cenario.organization.id);
    expect(resultado.ownerId).toBe(dono.id);
  });

  test("consumo atômico: a segunda tentativa de consumir o MESMO token falha", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { batchId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });

    const primeiro = await consumirTokenValidacao(prisma, batchId);
    const segundo = await consumirTokenValidacao(prisma, batchId);
    expect(primeiro).toBe(true);
    expect(segundo).toBe(false);
  });

  test("isolamento multi-tenant: token de uma organização usado com a organização ERRADA é recusado, SEM consumir o token", async () => {
    const { cenario: org1, dono, imovel } = await cenarioComImovelEDono();
    const org2 = await criarCenario();
    cenarios.push(org2);

    const { token, requestId } = await criarLoteComToken({
      organizationId: org1.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });

    const respostaCrossTenant = await responderValidacaoProprietario({
      token,
      organizationIdEsperado: org2.organization.id, // organização ERRADA.
      respostas: [{ requestId, decisao: "CONFIRMA_TUDO" }],
    });
    expect(respostaCrossTenant.ok).toBe(false);

    // O token continua válido — a tentativa cross-tenant não o consumiu.
    const verificacao = await verificarTokenValidacao(token);
    expect(verificacao.valido).toBe(true);
  });

  test("acesso indevido: um requestId de OUTRO lote/organização nunca é afetado pela resposta", async () => {
    const { cenario: org1, dono: dono1, imovel: imovel1 } = await cenarioComImovelEDono();
    const { cenario: org2, dono: dono2, imovel: imovel2 } = await cenarioComImovelEDono();

    const loteOrg1 = await criarLoteComToken({
      organizationId: org1.organization.id,
      ownerId: dono1.id,
      propertyId: imovel1.id,
    });
    const loteOrg2 = await criarLoteComToken({
      organizationId: org2.organization.id,
      ownerId: dono2.id,
      propertyId: imovel2.id,
    });

    // Usa o token da org1, mas tenta responder o requestId da org2 —
    // misturado com um requestId legítimo da própria org1.
    await responderValidacaoProprietario({
      token: loteOrg1.token,
      organizationIdEsperado: org1.organization.id,
      respostas: [
        { requestId: loteOrg1.requestId, decisao: "CONFIRMA_TUDO" },
        { requestId: loteOrg2.requestId, decisao: "CONFIRMA_TUDO" },
      ],
    });

    const requestOrg2Depois = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: loteOrg2.requestId, organizationId: org2.organization.id },
    });
    // Nunca respondida — o requestId de outro lote é ignorado, nunca
    // afetado por um token que não é dele.
    expect(requestOrg2Depois.status).toBe("AGUARDANDO_PROPRIETARIO");
    expect(requestOrg2Depois.decisao).toBeNull();
  });

  test("invariância: a resposta do proprietário NUNCA altera o Property, só a Request", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token, requestId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      snapshotDados: { price: 500000 },
    });

    const precoAntes = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { price: true },
    });

    const resultado = await responderValidacaoProprietario({
      token,
      organizationIdEsperado: cenario.organization.id,
      respostas: [
        {
          requestId,
          decisao: "PROPOE_ALTERACAO",
          alteracoesPropostas: { price: 999999 },
        },
      ],
    });
    expect(resultado.ok).toBe(true);

    const precoDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { price: true },
    });
    expect(precoDepois.price?.toString()).toBe(precoAntes.price?.toString());

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("AGUARDANDO_ANALISE");
    expect((request.alteracoesPropostas as Record<string, unknown>).price).toBe(999999);
  });

  test("reutilização: o mesmo token não pode responder duas vezes", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token, requestId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });

    const primeira = await responderValidacaoProprietario({
      token,
      organizationIdEsperado: cenario.organization.id,
      respostas: [{ requestId, decisao: "CONFIRMA_TUDO" }],
    });
    expect(primeira.ok).toBe(true);

    const segunda = await responderValidacaoProprietario({
      token,
      organizationIdEsperado: cenario.organization.id,
      respostas: [{ requestId, decisao: "CONFIRMA_TUDO" }],
    });
    expect(segunda.ok).toBe(false);
  });

  test("auditoria: a resposta do proprietário é registrada no ActivityLog, sem userId (sem conta)", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { token, requestId } = await criarLoteComToken({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
    });

    await responderValidacaoProprietario({
      token,
      organizationIdEsperado: cenario.organization.id,
      respostas: [{ requestId, decisao: "CONFIRMA_TUDO" }],
    });

    const log = await prisma.activityLog.findFirst({
      where: {
        organizationId: cenario.organization.id,
        entity: "PropertyValidationRequest",
        entityId: requestId,
        action: "respondido_proprietario",
      },
    });
    expect(log).not.toBeNull();
    expect(log?.userId).toBeNull();
  });
});
