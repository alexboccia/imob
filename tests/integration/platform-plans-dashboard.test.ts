import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import { buscarIndicadoresPlanos, buscarPlanosComMetricas } from "@/lib/platform/plans-dashboard";

// Fase 152.1 — mesma lição de isolamento já aplicada em
// platform-organizations-dashboard.test.ts (Fase 151.1):
// fileParallelism:true roda todo arquivo de integração contra o MESMO
// banco de teste, então medir um agregado GLOBAL (buscarIndicadoresPlanos)
// com "antes/depois" é uma corrida com outros arquivos de teste. Como
// criarCenario cria um Plan NOVO e EXCLUSIVO por cenário (nunca
// compartilhado entre testes), buscarPlanosComMetricas pode ser
// verificado com segurança filtrando pelo próprio planId do teste — sem
// depender de nenhum "antes/depois" do total global.
describe("plans-dashboard.ts (Fase 152.1)", () => {
  let cenarioComercial: Awaited<ReturnType<typeof criarCenario>> | null = null;
  let cenarioDemo: Awaited<ReturnType<typeof criarCenario>> | null = null;

  afterEach(async () => {
    if (cenarioComercial) {
      await cenarioComercial.destruir();
      cenarioComercial = null;
    }
    if (cenarioDemo) {
      await cenarioDemo.destruir();
      cenarioDemo = null;
    }
  });

  test("GA) buscarPlanosComMetricas conta assinatura ACTIVE e soma o MRR efetivo (com override)", async () => {
    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({
      where: { id: cenarioComercial.organization.id },
      data: { priceMonthlyCentsOverride: 7000 },
    });
    await prisma.subscription.create({
      data: {
        organizationId: cenarioComercial.organization.id,
        planId: cenarioComercial.plano.id,
        status: "ACTIVE",
      },
    });

    const metricas = await buscarPlanosComMetricas();
    const doMeuPlano = metricas.find((m) => m.id === cenarioComercial!.plano.id);
    expect(doMeuPlano).toBeDefined();
    expect(doMeuPlano!.organizacoesCount).toBe(1);
    expect(doMeuPlano!.assinaturasComerciaisCount).toBe(1);
    // Override (70,00) vence o preço de catálogo (100,00) — mesma regra
    // de precoEfetivoCents, reaproveitada, nunca duplicada aqui.
    expect(doMeuPlano!.mrrCents).toBe(7000);
  });

  test("GB) organização Demo com assinatura ACTIVE não entra nas métricas comerciais do plano", async () => {
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });
    await prisma.subscription.create({
      data: { organizationId: cenarioDemo.organization.id, planId: cenarioDemo.plano.id, status: "ACTIVE" },
    });

    const metricas = await buscarPlanosComMetricas();
    const doMeuPlano = metricas.find((m) => m.id === cenarioDemo!.plano.id);
    expect(doMeuPlano).toBeDefined();
    // A organização Demo ainda é contada como "vinculada" (operacional)...
    expect(doMeuPlano!.organizacoesCount).toBe(1);
    // ...mas nunca como assinatura comercial nem como receita.
    expect(doMeuPlano!.assinaturasComerciaisCount).toBe(0);
    expect(doMeuPlano!.mrrCents).toBe(0);
  });

  test("GC) organização suspensa (active:false) com assinatura ACTIVE não entra nas métricas comerciais", async () => {
    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenarioComercial.organization.id }, data: { active: false } });
    await prisma.subscription.create({
      data: { organizationId: cenarioComercial.organization.id, planId: cenarioComercial.plano.id, status: "ACTIVE" },
    });

    const metricas = await buscarPlanosComMetricas();
    const doMeuPlano = metricas.find((m) => m.id === cenarioComercial!.plano.id);
    expect(doMeuPlano!.assinaturasComerciaisCount).toBe(0);
    expect(doMeuPlano!.mrrCents).toBe(0);
  });

  test("GD) buscarIndicadoresPlanos executa e devolve a forma esperada (smoke test, sem depender de valor absoluto global)", async () => {
    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.subscription.create({
      data: { organizationId: cenarioComercial.organization.id, planId: cenarioComercial.plano.id, status: "ACTIVE" },
    });

    const indicadores = await buscarIndicadoresPlanos();
    expect(typeof indicadores.totalPlanos).toBe("number");
    expect(indicadores.totalPlanos).toBeGreaterThanOrEqual(1);
    expect(indicadores.planosDisponiveis + indicadores.planosIndisponiveis).toBe(indicadores.totalPlanos);
    expect(indicadores.assinaturasComerciaisAtivas).toBeGreaterThanOrEqual(1);
    expect(indicadores.mrrCents).toBeGreaterThanOrEqual(0);
  });

  test("GE) plano em trial conta como 'organização em avaliação' enquanto o trial estiver ativo", async () => {
    cenarioComercial = await criarCenario({ isTrial: true, trialDays: 14 });

    const idDoMeuPlano = cenarioComercial.plano.id;
    const emAvaliacaoComEsteTipoDePlano = await prisma.organization.count({
      where: { planId: idDoMeuPlano, active: true, plan: { isTrial: true } },
    });
    expect(emAvaliacaoComEsteTipoDePlano).toBe(1);
  });
});
