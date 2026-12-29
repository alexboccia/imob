import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import {
  buscarIndicadoresOrganizacoes,
  buscarDistribuicaoDemoComercial,
} from "@/lib/platform/organizations-dashboard";

// Fase 151.1 — mesma regra fixa da Central Financeira (Fase 150): Demo
// nunca entra em indicador comercial/financeiro. Aqui o que importa é
// "organizacoesComerciais"/"clientesComAssinaturaAtiva" (que filtram
// isDemo:false) continuarem corretos mesmo quando existe uma org Demo
// com assinatura ativa no banco.
describe("buscarIndicadoresOrganizacoes / buscarDistribuicaoDemoComercial (Fase 151.1)", () => {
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

  test("EA) organização Demo com assinatura ativa não conta como cliente comercial com assinatura ativa", async () => {
    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });

    await prisma.subscription.create({
      data: {
        organizationId: cenarioComercial.organization.id,
        planId: cenarioComercial.plano.id,
        status: "ACTIVE",
      },
    });
    await prisma.subscription.create({
      data: {
        organizationId: cenarioDemo.organization.id,
        planId: cenarioDemo.plano.id,
        status: "ACTIVE",
      },
    });

    const antes = await buscarIndicadoresOrganizacoes();

    // A própria contagem de "clientesComAssinaturaAtiva" exclui Demo —
    // a diferença causada por estes dois cenários novos deve ser
    // exatamente 1 (só o comercial), nunca 2.
    await prisma.subscription.deleteMany({
      where: { organizationId: { in: [cenarioComercial.organization.id, cenarioDemo.organization.id] } },
    });
    const depois = await buscarIndicadoresOrganizacoes();

    expect(antes.clientesComAssinaturaAtiva - depois.clientesComAssinaturaAtiva).toBe(1);
  });

  test("EB) buscarDistribuicaoDemoComercial classifica Demo e comercial corretamente", async () => {
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });

    const antes = await buscarDistribuicaoDemoComercial();
    const demoAntes = antes.find((d) => d.tipo === "Demo")?.total ?? 0;

    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    const depois = await buscarDistribuicaoDemoComercial();
    const demoDepois = depois.find((d) => d.tipo === "Demo")?.total ?? 0;
    const comercialAntes = antes.find((d) => d.tipo === "Comercial")?.total ?? 0;
    const comercialDepois = depois.find((d) => d.tipo === "Comercial")?.total ?? 0;

    // Só o cenário comercial foi criado depois da primeira leitura —
    // Demo não deve se mover, Comercial deve subir em exatamente 1.
    expect(demoDepois).toBe(demoAntes);
    expect(comercialDepois - comercialAntes).toBe(1);
  });

  test("EC) organização com domínio PENDING entra em organizacoesComPendencias", async () => {
    cenarioComercial = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    const antes = await buscarIndicadoresOrganizacoes();

    await prisma.organizationDomain.create({
      data: {
        organizationId: cenarioComercial.organization.id,
        hostname: `teste-fase-151-${cenarioComercial.organization.id}.exemplo.invalid`,
        type: "CUSTOM",
        status: "PENDING",
        verificationToken: `tok-${cenarioComercial.organization.id}`,
      },
    });
    const depois = await buscarIndicadoresOrganizacoes();

    expect(depois.organizacoesComPendencias - antes.organizacoesComPendencias).toBe(1);
  });
});
