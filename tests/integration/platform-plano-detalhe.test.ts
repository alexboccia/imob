import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import {
  buscarOrganizacoesDoPlano,
  buscarDesempenhoPlano,
  buscarHistoricoPrecoPlano,
} from "@/lib/platform/plano-detalhe";
import { mesAtual } from "@/lib/mes-cobranca";

// Fase 152.3 — mesma lição de isolamento das fases 151.1/152.1/152.2:
// criarCenario cria um Plan exclusivo por teste, então todas as funções
// aqui (escopadas por planId) podem ser verificadas com segurança sob
// fileParallelism.
describe("plano-detalhe.ts (Fase 152.3)", () => {
  let cenario: Awaited<ReturnType<typeof criarCenario>> | null = null;

  afterEach(async () => {
    if (cenario) {
      await cenario.destruir();
      cenario = null;
    }
  });

  test("IA) buscarOrganizacoesDoPlano mostra o valor EFETIVO contratado (override) e marca temOverridePreco", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({
      where: { id: cenario.organization.id },
      data: { priceMonthlyCentsOverride: 5000 },
    });

    const organizacoes = await buscarOrganizacoesDoPlano(cenario.plano.id);
    expect(organizacoes).toHaveLength(1);
    expect(organizacoes[0].valorContratadoCents).toBe(5000);
    expect(organizacoes[0].temOverridePreco).toBe(true);
  });

  test("IB) buscarOrganizacoesDoPlano sem override usa o preço de catálogo", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 9900 });

    const organizacoes = await buscarOrganizacoesDoPlano(cenario.plano.id);
    expect(organizacoes[0].valorContratadoCents).toBe(9900);
    expect(organizacoes[0].temOverridePreco).toBe(false);
  });

  test("IC) buscarDesempenhoPlano soma MRR só das assinaturas ACTIVE deste plano, organização Demo excluída", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.subscription.create({
      data: { organizationId: cenario.organization.id, planId: cenario.plano.id, status: "ACTIVE" },
    });

    const desempenho = await buscarDesempenhoPlano(cenario.plano.id, mesAtual());
    expect(desempenho.assinaturasAtivas).toBe(1);
    expect(desempenho.mrrCents).toBe(10000);
    expect(desempenho.arrCents).toBe(120000);
  });

  test("ID) buscarDesempenhoPlano não conta organização Demo mesmo com assinatura ACTIVE", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenario.organization.id }, data: { isDemo: true } });
    await prisma.subscription.create({
      data: { organizationId: cenario.organization.id, planId: cenario.plano.id, status: "ACTIVE" },
    });

    const desempenho = await buscarDesempenhoPlano(cenario.plano.id, mesAtual());
    expect(desempenho.assinaturasAtivas).toBe(0);
    expect(desempenho.mrrCents).toBe(0);
  });

  test("IE) buscarHistoricoPrecoPlano lê o PLAN_UPDATED do audit log e ignora alterações sem mudança de preço", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    const operador = await prisma.platformOperator.create({
      data: { name: "Teste 152.3", email: `op-152-3-${cenario.plano.id}@exemplo.invalid`, passwordHash: "x", role: "SUPER_ADMIN" },
    });

    await prisma.platformAuditLog.create({
      data: {
        platformOperatorId: operador.id,
        action: "PLAN_UPDATED",
        entity: "Plan",
        entityId: cenario.plano.id,
        metadata: { priceMonthlyCentsAntes: 10000, priceMonthlyCentsDepois: 12000 },
      },
    });
    // Alteração que não mexeu no preço (ex: só mudou a descrição) —
    // nunca deve aparecer como "mudança de preço".
    await prisma.platformAuditLog.create({
      data: {
        platformOperatorId: operador.id,
        action: "PLAN_UPDATED",
        entity: "Plan",
        entityId: cenario.plano.id,
        metadata: { priceMonthlyCentsAntes: 12000, priceMonthlyCentsDepois: 12000 },
      },
    });

    const historico = await buscarHistoricoPrecoPlano(cenario.plano.id);
    expect(historico).toHaveLength(1);
    expect(historico[0].precoAntesCents).toBe(10000);
    expect(historico[0].precoDepoisCents).toBe(12000);

    await prisma.platformAuditLog.deleteMany({ where: { entityId: cenario.plano.id } });
    await prisma.platformOperator.delete({ where: { id: operador.id } });
  });
});
