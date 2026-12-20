import { describe, test, expect, afterEach } from "vitest";
import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";
import { revisarValidacao } from "@/lib/validacao-imovel/aprovacao";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function criarRequestAguardandoAnalise(opcoes: {
  organizationId: string;
  ownerId: string;
  propertyId: string;
  decisao: string;
  alteracoesPropostas?: Record<string, unknown>;
  snapshotDados?: Record<string, unknown>;
}) {
  const batch = await prisma.propertyValidationBatch.create({
    data: {
      organizationId: opcoes.organizationId,
      ownerId: opcoes.ownerId,
      origin: "MANUAL",
      tokenHash: `hash-fake-${Math.random().toString(36).slice(2)}`,
      expiresAt: new Date(Date.now() + 86400000),
    },
  });
  const request = await prisma.propertyValidationRequest.create({
    data: {
      organizationId: opcoes.organizationId,
      batchId: batch.id,
      propertyId: opcoes.propertyId,
      status: "AGUARDANDO_ANALISE",
      decisao: opcoes.decisao as never,
      alteracoesPropostas: opcoes.alteracoesPropostas as Prisma.InputJsonValue | undefined,
      snapshotDados: (opcoes.snapshotDados ?? { price: 500000, condoFee: 500, bedrooms: 2 }) as Prisma.InputJsonValue,
      respondedAt: new Date(),
    },
  });
  return { requestId: request.id };
}

describe("Fase 145 — revisarValidacao / aprovação administrativa (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function cenarioComImovelEDono() {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovel = await criarImovel({
      organizationId: cenario.organization.id,
      price: 500000,
      bedrooms: 2,
    });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: dono.id, condoFee: 500 },
    });
    return { cenario, dono, imovel };
  }

  test("aprovar tudo (PROPOE_ALTERACAO) aplica os campos propostos ao Property", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 480000, bedrooms: 3 },
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_tudo" },
    });

    expect(resultado.ok).toBe(true);
    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(Number(imovelDepois.price)).toBe(480000);
    expect(imovelDepois.bedrooms).toBe(3);

    const requestDepois = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(requestDepois.status).toBe("ATUALIZADO");
    expect(requestDepois.reviewedAt).not.toBeNull();
  });

  test("aprovar PARCIALMENTE só aplica os campos escolhidos — o resto permanece", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 450000, condoFee: 650 },
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_parcial", campos: ["price"] },
    });

    expect(resultado.ok).toBe(true);
    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(Number(imovelDepois.price)).toBe(450000);
    expect(Number(imovelDepois.condoFee)).toBe(500); // não escolhido — inalterado.
  });

  test("rejeitar NUNCA altera o Property e exige justificativa", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 999999 },
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "rejeitar", justificativa: "Valor incompatível com o mercado." },
    });

    expect(resultado.ok).toBe(true);
    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(Number(imovelDepois.price)).toBe(500000); // nunca mudou.

    const requestDepois = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(requestDepois.status).toBe("REJEITADO");
    expect(requestDepois.justificativaRejeicao).toBe("Valor incompatível com o mercado.");
  });

  test("confirmar sem alteração só é válido quando a decisão foi CONFIRMA_TUDO", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId: requestConfirma } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "CONFIRMA_TUDO",
    });

    const resultadoOk = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId: requestConfirma,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "confirmar_sem_alteracao" },
    });
    expect(resultadoOk.ok).toBe(true);
    const requestDepois = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestConfirma, organizationId: cenario.organization.id },
    });
    expect(requestDepois.status).toBe("CONFIRMADO");

    const { requestId: requestAlteracao } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 1 },
    });
    const resultadoRecusado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId: requestAlteracao,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "confirmar_sem_alteracao" },
    });
    expect(resultadoRecusado.ok).toBe(false);
  });

  test("decisão VENDIDO muda Property.status para SOLD ao aprovar", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "VENDIDO",
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_tudo" },
    });

    expect(resultado.ok).toBe(true);
    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(imovelDepois.status).toBe("SOLD");
  });

  test("decisão REMOVER_ANUNCIO arquiva o imóvel, nunca exclui", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "REMOVER_ANUNCIO",
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_tudo" },
    });

    expect(resultado.ok).toBe(true);
    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(imovelDepois.archivedAt).not.toBeNull();

    const aindaExiste = await prisma.property.findFirst({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(aindaExiste).not.toBeNull(); // nunca excluído de verdade.
  });

  test("conflito de edição concorrente: aprovação é recusada e o valor editado manualmente NÃO é sobrescrito", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 490000 },
      snapshotDados: { price: 500000 },
    });

    // Edição concorrente: um corretor mudou o preço manualmente DEPOIS
    // que a solicitação foi criada (o snapshot ficou com 500000).
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { price: 520000 },
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_tudo" },
    });

    expect(resultado.ok).toBe(false);
    if (resultado.ok) throw new Error("unreachable");
    expect(resultado.conflitos?.some((c) => c.campo === "price")).toBe(true);

    const imovelDepois = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
    });
    expect(Number(imovelDepois.price)).toBe(520000); // o valor manual prevalece.
  });

  test("revisar uma solicitação já concluída é recusado (sem reprocessamento)", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "CONFIRMA_TUDO",
    });
    await prisma.propertyValidationRequest.updateMany({
      where: { id: requestId, organizationId: cenario.organization.id },
      data: { status: "CONFIRMADO" },
    });

    const resultado = await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "confirmar_sem_alteracao" },
    });
    expect(resultado.ok).toBe(false);
  });

  test("atomicidade: a atualização do imóvel, a mudança de status e o log de auditoria acontecem juntos", async () => {
    const { cenario, dono, imovel } = await cenarioComImovelEDono();
    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: cenario.organization.id,
      ownerId: dono.id,
      propertyId: imovel.id,
      decisao: "PROPOE_ALTERACAO",
      alteracoesPropostas: { price: 475000 },
    });

    await revisarValidacao({
      organizationId: cenario.organization.id,
      requestId,
      actorUserId: cenario.usuario.id,
      actorMemberId: cenario.membro.id,
      acao: { tipo: "aprovar_tudo" },
    });

    const log = await prisma.activityLog.findFirst({
      where: {
        organizationId: cenario.organization.id,
        entity: "Property",
        entityId: imovel.id,
        action: "validacao_aprovada_campos",
      },
    });
    expect(log).not.toBeNull();
    expect((log?.payload as Record<string, unknown>)?.priceAntes).toBe("500000");
    expect((log?.payload as Record<string, unknown>)?.priceDepois).toBe("475000");
  });

  test("isolamento multi-tenant: revisar um requestId de OUTRA organização é recusado", async () => {
    const { cenario: org1, dono: dono1, imovel: imovel1 } = await cenarioComImovelEDono();
    const org2 = await criarCenario();
    cenarios.push(org2);

    const { requestId } = await criarRequestAguardandoAnalise({
      organizationId: org1.organization.id,
      ownerId: dono1.id,
      propertyId: imovel1.id,
      decisao: "CONFIRMA_TUDO",
    });

    const resultado = await revisarValidacao({
      organizationId: org2.organization.id, // organização ERRADA.
      requestId,
      actorUserId: org2.usuario.id,
      actorMemberId: org2.membro.id,
      acao: { tipo: "confirmar_sem_alteracao" },
    });

    expect(resultado.ok).toBe(false);
  });
});
