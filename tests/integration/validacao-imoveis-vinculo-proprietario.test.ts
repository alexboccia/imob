import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";
import {
  vincularProprietarioImovel,
  desvincularProprietarioImovel,
} from "@/lib/validacao-imovel/proprietario";
import { responderValidacaoProprietario } from "@/lib/validacao-imovel/resposta";

// Fase 145.1 — cobertura permanente da vinculação de proprietário, o
// bloqueador real encontrado na homologação em produção da Fase 145:
// Property.ownerId existia no schema desde o início, mas nenhuma tela
// jamais escrevia nele.

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function criarBatchComRequestAbertos(opcoes: {
  organizationId: string;
  ownerId: string;
  propertyId: string;
  status?: "AGUARDANDO_PROPRIETARIO" | "AGUARDANDO_ENVIO" | "AGUARDANDO_ANALISE";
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
      status: opcoes.status ?? "AGUARDANDO_PROPRIETARIO",
      snapshotDados: { price: 500000 },
    },
  });
  return { batchId: batch.id, requestId: request.id };
}

describe("Fase 145.1 — vincularProprietarioImovel / desvincularProprietarioImovel (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function novoCenario() {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    return cenario;
  }

  test("vincula proprietário a um imóvel sem nenhum", async () => {
    const cenario = await novoCenario();
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.solicitacoesCanceladas).toBe(0);

    const imovelAtualizado = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { ownerId: true },
    });
    expect(imovelAtualizado.ownerId).toBe(pessoa.id);

    const log = await prisma.activityLog.findFirst({
      where: { organizationId: cenario.organization.id, entity: "Property", entityId: imovel.id },
      orderBy: { createdAt: "desc" },
    });
    expect(log?.action).toBe("proprietario_vinculado");
  });

  test("vincular a MESMA pessoa já vinculada não cancela nada (não é troca)", async () => {
    const cenario = await novoCenario();
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: pessoa.id },
    });
    const { requestId } = await criarBatchComRequestAbertos({
      organizationId: cenario.organization.id,
      ownerId: pessoa.id,
      propertyId: imovel.id,
    });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.solicitacoesCanceladas).toBe(0);
    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("AGUARDANDO_PROPRIETARIO");
  });

  test("trocar de proprietário cancela a solicitação em aberto do antigo dono para ESTE imóvel", async () => {
    const cenario = await novoCenario();
    const donoAntigo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const donoNovo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: donoAntigo.id },
    });
    const { requestId } = await criarBatchComRequestAbertos({
      organizationId: cenario.organization.id,
      ownerId: donoAntigo.id,
      propertyId: imovel.id,
    });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: donoNovo.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.solicitacoesCanceladas).toBe(1);

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("CANCELADO");

    const imovelAtualizado = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { ownerId: true },
    });
    expect(imovelAtualizado.ownerId).toBe(donoNovo.id);

    const log = await prisma.activityLog.findFirst({
      where: { organizationId: cenario.organization.id, entity: "Property", entityId: imovel.id },
      orderBy: { createdAt: "desc" },
    });
    expect(log?.action).toBe("proprietario_alterado");
    expect((log?.payload as Record<string, unknown>)?.solicitacoesCanceladas).toBe(1);
  });

  test("histórico CONCLUÍDO (CONFIRMADO/ATUALIZADO) não é cancelado ao trocar de proprietário", async () => {
    const cenario = await novoCenario();
    const donoAntigo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const donoNovo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: donoAntigo.id },
    });
    const { requestId } = await criarBatchComRequestAbertos({
      organizationId: cenario.organization.id,
      ownerId: donoAntigo.id,
      propertyId: imovel.id,
      status: "AGUARDANDO_ANALISE",
    });
    await prisma.propertyValidationRequest.updateMany({
      where: { id: requestId, organizationId: cenario.organization.id },
      data: { status: "CONFIRMADO", reviewedAt: new Date() },
    });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: donoNovo.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.solicitacoesCanceladas).toBe(0);

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("CONFIRMADO");
  });

  test("proprietário anterior perde acesso: token do lote não consegue mais responder a ESTE imóvel após a troca", async () => {
    const cenario = await novoCenario();
    const donoAntigo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const donoNovo = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: donoAntigo.id },
    });

    const { batchId, requestId } = await criarBatchComRequestAbertos({
      organizationId: cenario.organization.id,
      ownerId: donoAntigo.id,
      propertyId: imovel.id,
    });
    const token = "token-bruto-de-teste";
    const { hashTokenValidacao } = await import("@/lib/validacao-imovel/token");
    await prisma.propertyValidationBatch.update({
      where: { id: batchId },
      data: { tokenHash: hashTokenValidacao(token) },
    });

    await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: donoNovo.id,
      actorUserId: cenario.usuario.id,
    });

    const resposta = await responderValidacaoProprietario({
      token,
      organizationIdEsperado: cenario.organization.id,
      respostas: [{ requestId, decisao: "CONFIRMA_TUDO" }],
    });

    // A mensagem é a mesma genérica de "link inválido" — ver resposta.ts:
    // nenhuma resposta válida sobra depois do filtro por
    // status === AGUARDANDO_PROPRIETARIO (agora CANCELADO).
    expect(resposta.ok).toBe(false);
    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("CANCELADO");
    expect(request.decisao).toBeNull();
  });

  test("desvincula proprietário existente (ownerId vira null, cadastro da pessoa preservado)", async () => {
    const cenario = await novoCenario();
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: pessoa.id },
    });

    const resultado = await desvincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    const imovelAtualizado = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { ownerId: true },
    });
    expect(imovelAtualizado.ownerId).toBeNull();

    const pessoaAinda = await prisma.person.findFirst({
      where: { id: pessoa.id, organizationId: cenario.organization.id },
    });
    expect(pessoaAinda).not.toBeNull();
  });

  test("desvincular cancela a solicitação em aberto do imóvel", async () => {
    const cenario = await novoCenario();
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await prisma.property.updateMany({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      data: { ownerId: pessoa.id },
    });
    const { requestId } = await criarBatchComRequestAbertos({
      organizationId: cenario.organization.id,
      ownerId: pessoa.id,
      propertyId: imovel.id,
    });

    const resultado = await desvincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.solicitacoesCanceladas).toBe(1);
    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { id: requestId, organizationId: cenario.organization.id },
    });
    expect(request.status).toBe("CANCELADO");
  });

  test("desvincular um imóvel que já não tem proprietário é recusado", async () => {
    const cenario = await novoCenario();
    const imovel = await criarImovel({ organizationId: cenario.organization.id });

    const resultado = await desvincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
  });

  test("vincular uma pessoa de OUTRA organização é recusado (cross-tenant)", async () => {
    const cenario = await novoCenario();
    const outraOrg = await novoCenario();
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    const pessoaDeOutraOrg = await criarPessoa({
      organizationId: outraOrg.organization.id,
      roles: ["OWNER"],
    });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: pessoaDeOutraOrg.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
    const imovelAtualizado = await prisma.property.findFirstOrThrow({
      where: { id: imovel.id, organizationId: cenario.organization.id },
      select: { ownerId: true },
    });
    expect(imovelAtualizado.ownerId).toBeNull();
  });

  test("vincular a um imóvel de OUTRA organização é recusado (cross-tenant)", async () => {
    const cenario = await novoCenario();
    const outraOrg = await novoCenario();
    const imovelDeOutraOrg = await criarImovel({ organizationId: outraOrg.organization.id });
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovelDeOutraOrg.id,
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
    const imovelAtualizado = await prisma.property.findFirstOrThrow({
      where: { id: imovelDeOutraOrg.id, organizationId: outraOrg.organization.id },
      select: { ownerId: true },
    });
    expect(imovelAtualizado.ownerId).toBeNull();
  });

  test("vincular uma pessoa ARQUIVADA é recusado", async () => {
    const cenario = await novoCenario();
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });
    await prisma.person.updateMany({
      where: { id: pessoa.id, organizationId: cenario.organization.id },
      data: { archivedAt: new Date() },
    });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
  });

  test("vincular proprietário SEM e-mail é permitido (a exigência de e-mail é só na hora de solicitar validação)", async () => {
    const cenario = await novoCenario();
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
  });

  test("vincular um imóvel inexistente é recusado", async () => {
    const cenario = await novoCenario();
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id, roles: ["OWNER"] });

    const resultado = await vincularProprietarioImovel({
      organizationId: cenario.organization.id,
      propertyId: "id-inexistente",
      personId: pessoa.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
  });
});
