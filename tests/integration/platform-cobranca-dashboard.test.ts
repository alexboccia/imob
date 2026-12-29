import { describe, test, expect, afterEach, vi } from "vitest";
import { prisma, prismaPlatform } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";

// Mesma estratégia de mock das demais suítes de Platform Admin.
const mockAuth = vi.hoisted(() => vi.fn());

vi.mock("@/lib/platform/auth", () => ({
  auth: mockAuth,
  requirePlatformOperator: async () => {
    const { redirect } = await import("next/navigation");
    const { prisma } = await import("@/lib/prisma");
    const session = await mockAuth();
    if (!session?.user?.platformOperatorId) {
      redirect("/platform/login");
      throw new Error("NEXT_REDIRECT (mock): sem sessão/operador válido");
    }
    const operador = await prisma.platformOperator.findUnique({
      where: { id: session.user.platformOperatorId },
      select: { id: true, role: true, active: true },
    });
    if (!operador || !operador.active) {
      redirect("/platform/login");
      throw new Error("NEXT_REDIRECT (mock): sem sessão/operador válido");
    }
    return { id: operador.id, role: operador.role };
  },
}));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { auth } from "@/lib/platform/auth";
import { atualizarCobranca } from "@/app/platform/organizations/[id]/actions";
import { lancarFatura, lancarFaturasEmLote } from "@/app/platform/cobranca/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import {
  buscarIndicadoresFinanceiros,
  buscarReceitaPorPlano,
  buscarFaturasVencidas,
} from "@/lib/billing/dashboard-financeiro";

function formData(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [chave, valor] of Object.entries(campos)) fd.set(chave, valor);
  return fd;
}

async function autenticarComoOperador() {
  const operador = await criarPlatformOperator({ role: "SUPER_ADMIN" });
  vi.mocked(auth).mockResolvedValue({
    user: { platformOperatorId: operador.id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  return operador;
}

describe("Central Financeira — exclusão de organizações Demo da receita real", () => {
  let operadorId: string | undefined;
  let cenarioReal: Awaited<ReturnType<typeof criarCenario>> | undefined;
  let cenarioDemo: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenarioReal) await cenarioReal.destruir();
    if (cenarioDemo) await cenarioDemo.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenarioReal = undefined;
    cenarioDemo = undefined;
  });

  test("DA) MRR, assinaturas ativas e ticket médio ignoram organização isDemo=true", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 100000 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });

    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );
    await atualizarCobranca(
      cenarioDemo.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );

    const indicadores = await buscarIndicadoresFinanceiros("2026-01");
    expect(indicadores.mrrCents).toBe(20000);
    expect(indicadores.assinaturasAtivas).toBe(1);
    expect(indicadores.ticketMedioCents).toBe(20000);
  });

  test("DB) receita por plano soma só organizações reais com assinatura ativa", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 15000 });
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 999900 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });

    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );
    await atualizarCobranca(
      cenarioDemo.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );

    const porPlano = await buscarReceitaPorPlano();
    const mrrTotal = porPlano.reduce((soma, p) => soma + p.mrrCents, 0);
    expect(mrrTotal).toBe(15000);
  });

  test("DC) lançamento em lote nunca cria fatura para organização Demo", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 999900 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });
    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );
    await atualizarCobranca(
      cenarioDemo.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );

    await lancarFaturasEmLote(ESTADO_INICIAL_ACAO, formData({ mes: "2026-02" }));

    const faturaReal = await prisma.invoice.findFirst({ where: { organizationId: cenarioReal.organization.id } });
    const faturaDemo = await prisma.invoice.findFirst({ where: { organizationId: cenarioDemo.organization.id } });
    expect(faturaReal).not.toBeNull();
    expect(faturaDemo).toBeNull();
  });

  test("DD) lançamento em lote é idempotente — rodar duas vezes no mesmo mês não duplica", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });
    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );

    await lancarFaturasEmLote(ESTADO_INICIAL_ACAO, formData({ mes: "2026-02" }));
    await lancarFaturasEmLote(ESTADO_INICIAL_ACAO, formData({ mes: "2026-02" }));

    const total = await prisma.invoice.count({ where: { organizationId: cenarioReal.organization.id } });
    expect(total).toBe(1);
  });

  test("DE) faturas vencidas nunca incluem organização Demo", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });
    cenarioDemo = await criarCenario({ isTrial: false, priceMonthlyCents: 999900 });
    await prisma.organization.update({ where: { id: cenarioDemo.organization.id }, data: { isDemo: true } });

    await lancarFatura(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ mes: "2020-01", dataVencimento: "2020-01-01" })
    );
    await lancarFatura(
      cenarioDemo.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ mes: "2020-01", dataVencimento: "2020-01-01" })
    );

    const vencidas = await buscarFaturasVencidas();
    const idsVencidas = vencidas.map((f) => f.organizationId);
    expect(idsVencidas).toContain(cenarioReal.organization.id);
    expect(idsVencidas).not.toContain(cenarioDemo.organization.id);
  });

  test("DF) atualizarCobranca grava BillingEvent ao iniciar e ao cancelar uma assinatura", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });

    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01" })
    );
    const iniciado = await prismaPlatform.billingEvent.findFirst({
      where: { organizationId: cenarioReal.organization.id, type: "ASSINATURA_INICIADA" },
    });
    expect(iniciado).not.toBeNull();

    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "CANCELED", dataInicio: "2026-01-01" })
    );
    const cancelado = await prismaPlatform.billingEvent.findFirst({
      where: { organizationId: cenarioReal.organization.id, type: "ASSINATURA_CANCELADA" },
    });
    expect(cancelado).not.toBeNull();
  });

  // Fase 150.1 — regressão de ponta a ponta do bug real relatado: a
  // próxima cobrança digitada como 24/01/2027 no formulário de Cobrança
  // (atualizarCobranca) precisa sair exatamente como 24/01/2027 na
  // Central Financeira, nunca 23/01/2027.
  test("DG) data digitada como 24/01/2027 em atualizarCobranca é lida de volta como 24/01/2027, nunca 23/01", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenarioReal = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });

    await atualizarCobranca(
      cenarioReal.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ status: "ACTIVE", dataInicio: "2026-01-01", dataProximaCobranca: "2027-01-24" })
    );

    const assinatura = await prismaPlatform.subscription.findFirstOrThrow({
      where: { organizationId: cenarioReal.organization.id },
    });
    expect(assinatura.currentPeriodEnd!.toISOString()).toBe("2027-01-24T00:00:00.000Z");

    const { formatarDataCalendario } = await import("@/lib/mes-cobranca");
    expect(formatarDataCalendario(assinatura.currentPeriodEnd)).toBe("24/01/2027");
  });
});
