import { describe, test, expect, afterEach } from "vitest";
import { prisma, prismaPlatform } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";

// Fase 122-A (AUD-121-001) — Development, PropertyAnalyticsEvent,
// PropertyInterestOffer, PropertyInterestParticipant,
// PropertyInterestParticipantPayment e PropertyPresentationMaterial
// entraram em TENANT_SCOPED_MODELS (src/lib/prisma.ts) nesta fase. Estes
// testes provam, para cada um dos 6: (1) acesso NEGADO — consulta sem
// organizationId explícito e sem contexto withOrganization() é recusada
// (fail-closed, nunca vaza dado); (2) acesso PERMITIDO/isolado —
// organizationId explícito de uma organização nunca retorna linhas de
// outra; (3) a via de escape legítima (prismaPlatform, usada pelo
// inventário de órfãos cross-tenant) continua funcionando sem o bypass
// de autorização ter sido removido por engano.

const cenarios: { destruir: () => Promise<void> }[] = [];
async function cenario(opcoes: Parameters<typeof criarCenario>[0] = {}) {
  const c = await criarCenario(opcoes);
  cenarios.push(c);
  return c;
}

afterEach(async () => {
  while (cenarios.length) await cenarios.pop()!.destruir();
});

describe("Fase 122-A — isolamento multi-tenant dos 6 models antes fora da guarda", () => {
  test("A) Development — negado sem organizationId, isolado entre organizações", async () => {
    const orgA = await cenario();
    const orgB = await cenario();
    await prisma.development.create({
      data: { organizationId: orgA.organization.id, name: "Residencial A" },
    });

    await expect(prisma.development.findMany({})).rejects.toThrow(/organizationId/);

    const vistoDeB = await prisma.development.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(vistoDeB).toHaveLength(0);

    const vistoDeA = await prisma.development.findMany({
      where: { organizationId: orgA.organization.id },
    });
    expect(vistoDeA).toHaveLength(1);
  });

  test("B) PropertyAnalyticsEvent — negado sem organizationId, isolado entre organizações", async () => {
    const orgA = await cenario();
    const orgB = await cenario();
    const imovelA = await criarImovel({ organizationId: orgA.organization.id });

    await prisma.propertyAnalyticsEvent.create({
      data: {
        organizationId: orgA.organization.id,
        propertyId: imovelA.id,
        type: "PROPERTY_VIEW",
        visitorHash: "visitante-teste-hash",
        occurredAt: new Date(),
      },
    });

    await expect(prisma.propertyAnalyticsEvent.findMany({})).rejects.toThrow(/organizationId/);

    const vistoDeB = await prisma.propertyAnalyticsEvent.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(vistoDeB).toHaveLength(0);
  });

  test("C) PropertyInterestOffer — negado sem organizationId, isolado entre organizações", async () => {
    const orgA = await cenario();
    const orgB = await cenario();
    const imovelA = await criarImovel({ organizationId: orgA.organization.id });
    const pessoaA = await criarPessoa({ organizationId: orgA.organization.id });
    const interesseA = await prisma.propertyInterest.create({
      data: { organizationId: orgA.organization.id, propertyId: imovelA.id, personId: pessoaA.id, stage: "PROPOSAL" },
    });
    await prisma.propertyInterestOffer.create({
      data: { organizationId: orgA.organization.id, propertyInterestId: interesseA.id, amount: 1000, side: "CLIENT" },
    });

    await expect(prisma.propertyInterestOffer.findMany({})).rejects.toThrow(/organizationId/);

    const vistoDeB = await prisma.propertyInterestOffer.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(vistoDeB).toHaveLength(0);
  });

  test("D) PropertyInterestParticipant e PropertyInterestParticipantPayment — negado sem organizationId, isolado entre organizações", async () => {
    const orgA = await cenario();
    const orgB = await cenario();
    const imovelA = await criarImovel({ organizationId: orgA.organization.id });
    const pessoaA = await criarPessoa({ organizationId: orgA.organization.id });
    const interesseA = await prisma.propertyInterest.create({
      data: {
        organizationId: orgA.organization.id,
        propertyId: imovelA.id,
        personId: pessoaA.id,
        stage: "WON",
        commissionValue: 5000,
      },
    });
    const participante = await prisma.propertyInterestParticipant.create({
      data: {
        organizationId: orgA.organization.id,
        propertyInterestId: interesseA.id,
        memberId: orgA.membro.id,
        allocationValue: 5000,
      },
    });
    await prisma.propertyInterestParticipantPayment.create({
      data: {
        organizationId: orgA.organization.id,
        participantId: participante.id,
        amount: 2500,
        paidAt: new Date(),
      },
    });

    await expect(prisma.propertyInterestParticipant.findMany({})).rejects.toThrow(/organizationId/);
    await expect(prisma.propertyInterestParticipantPayment.findMany({})).rejects.toThrow(/organizationId/);

    const participantesDeB = await prisma.propertyInterestParticipant.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(participantesDeB).toHaveLength(0);

    const pagamentosDeB = await prisma.propertyInterestParticipantPayment.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(pagamentosDeB).toHaveLength(0);
  });

  test("E) PropertyPresentationMaterial — negado sem organizationId, isolado entre organizações", async () => {
    const orgA = await cenario();
    const orgB = await cenario();
    const imovelA = await criarImovel({ organizationId: orgA.organization.id });
    await prisma.propertyPresentationMaterial.create({
      data: {
        organizationId: orgA.organization.id,
        propertyId: imovelA.id,
        name: "Book de vendas",
        url: `https://pub-teste.r2.dev/${orgA.organization.id}/materiais/00000000-0000-4000-8000-000000000000.pdf`,
        mimeType: "application/pdf",
        sortOrder: 0,
      },
    });

    await expect(prisma.propertyPresentationMaterial.findMany({})).rejects.toThrow(/organizationId/);

    const vistoDeB = await prisma.propertyPresentationMaterial.findMany({
      where: { organizationId: orgB.organization.id },
    });
    expect(vistoDeB).toHaveLength(0);
  });

  test("F) a via de escape legítima (prismaPlatform) continua funcionando — não é afetada pela guarda nova, porque deriva do client SEM a extensão de tenant-scoping", async () => {
    const orgA = await cenario();
    const imovelA = await criarImovel({ organizationId: orgA.organization.id });
    await prisma.propertyPresentationMaterial.create({
      data: {
        organizationId: orgA.organization.id,
        propertyId: imovelA.id,
        name: "Planta",
        url: `https://pub-teste.r2.dev/${orgA.organization.id}/materiais/11111111-1111-4111-8111-111111111111.pdf`,
        mimeType: "application/pdf",
        sortOrder: 0,
      },
    });

    // Mesma operação cross-tenant real de legacy-e-orfaos-actions.ts —
    // sem where de organizationId nenhum, e SEM lançar, porque
    // prismaPlatform nunca passou pela extensão que exige o filtro.
    const todos = await prismaPlatform.propertyPresentationMaterial.findMany({
      select: { url: true },
    });
    expect(todos.some((m) => m.url.includes(orgA.organization.id))).toBe(true);
  });
});
