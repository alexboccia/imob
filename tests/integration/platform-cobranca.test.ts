import { describe, test, expect, afterEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";

// Mesma estratégia de mock de tests/integration/platform-plans.test.ts —
// requirePlatformOperator reimplementado com a lógica real (sessão
// mockada + checagem de PlatformOperator.active no Postgres).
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
vi.mock("next/cache", () => ({
  revalidatePath: vi.fn(),
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

import { auth } from "@/lib/platform/auth";
import { lancarFatura, marcarFaturaPaga, anularFatura } from "@/app/platform/cobranca/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";

function formData(campos: Record<string, string>) {
  const fd = new FormData();
  for (const [chave, valor] of Object.entries(campos)) fd.set(chave, valor);
  return fd;
}

async function autenticarComoOperador(role: "SUPER_ADMIN" | "PLATFORM_ADMIN" = "SUPER_ADMIN") {
  const operador = await criarPlatformOperator({ role });
  vi.mocked(auth).mockResolvedValue({
    user: { platformOperatorId: operador.id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  return operador;
}

describe("Dashboard de Cobrança — lancarFatura", () => {
  let operadorId: string | undefined;
  let cenario: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenario = undefined;
  });

  test("CA) sem valor informado, usa o preço efetivo do plano como valor da fatura", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });

    const resultado = await lancarFatura(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ mes: "2026-01" })
    );
    expect(resultado.success).toBe(true);

    const invoice = await prisma.invoice.findFirstOrThrow({ where: { organizationId: cenario.organization.id } });
    expect(invoice.amountCents).toBe(29900);
    expect(invoice.status).toBe("OPEN");
    expect(invoice.dueDate!.toISOString().slice(0, 10)).toBe("2026-01-01");
  });

  test("CB) valor informado explicitamente substitui o preço do plano", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });

    await lancarFatura(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ mes: "2026-01", valor: "199,90" })
    );

    const invoice = await prisma.invoice.findFirstOrThrow({ where: { organizationId: cenario.organization.id } });
    expect(invoice.amountCents).toBe(19990);
  });

  test("CC) recusa um segundo lançamento para o mesmo mês", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });

    await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    const resultado = await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    expect(resultado.success).toBe(false);

    const total = await prisma.invoice.count({ where: { organizationId: cenario.organization.id } });
    expect(total).toBe(1);
  });

  test("CD) PLATFORM_ADMIN sem papel de acesso total não pode lançar fatura", async () => {
    const operador = await autenticarComoOperador("PLATFORM_ADMIN");
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });

    const resultado = await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    expect(resultado.success).toBe(false);

    const total = await prisma.invoice.count({ where: { organizationId: cenario.organization.id } });
    expect(total).toBe(0);
  });

  test("CE) grava audit log INVOICE_CREATED", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });

    await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));

    const log = await prisma.platformAuditLog.findFirst({
      where: { action: "INVOICE_CREATED", organizationId: cenario.organization.id },
    });
    expect(log).not.toBeNull();
  });
});

describe("Dashboard de Cobrança — marcarFaturaPaga / anularFatura", () => {
  let operadorId: string | undefined;
  let cenario: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenario = undefined;
  });

  test("CF) marcar como paga grava status PAID e cria um Payment correspondente", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });
    await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    const invoice = await prisma.invoice.findFirstOrThrow({ where: { organizationId: cenario.organization.id } });

    const resultado = await marcarFaturaPaga(invoice.id, ESTADO_INICIAL_ACAO, formData({}));
    expect(resultado.success).toBe(true);

    const invoiceAtualizada = await prisma.invoice.findFirstOrThrow({
      where: { id: invoice.id, organizationId: cenario.organization.id },
    });
    expect(invoiceAtualizada.status).toBe("PAID");
    expect(invoiceAtualizada.paidAt).not.toBeNull();

    const payment = await prisma.payment.findFirstOrThrow({ where: { invoiceId: invoice.id } });
    expect(payment.status).toBe("SUCCEEDED");
    expect(payment.amountCents).toBe(29900);
  });

  test("CG) uma fatura já paga não pode ser marcada como paga de novo", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });
    await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    const invoice = await prisma.invoice.findFirstOrThrow({ where: { organizationId: cenario.organization.id } });
    await marcarFaturaPaga(invoice.id, ESTADO_INICIAL_ACAO, formData({}));

    const resultado = await marcarFaturaPaga(invoice.id, ESTADO_INICIAL_ACAO, formData({}));
    expect(resultado.success).toBe(false);

    const total = await prisma.payment.count({ where: { invoiceId: invoice.id } });
    expect(total).toBe(1);
  });

  test("CH) anular libera o mês, e uma fatura já paga não pode ser anulada", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 29900 });
    await lancarFatura(cenario.organization.id, ESTADO_INICIAL_ACAO, formData({ mes: "2026-01" }));
    const invoice = await prisma.invoice.findFirstOrThrow({ where: { organizationId: cenario.organization.id } });

    const resultadoAnular = await anularFatura(invoice.id, ESTADO_INICIAL_ACAO, formData({}));
    expect(resultadoAnular.success).toBe(true);

    // Mês liberado: um novo lançamento pro mesmo mês agora é aceito.
    const resultadoNovoLancamento = await lancarFatura(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ mes: "2026-01" })
    );
    expect(resultadoNovoLancamento.success).toBe(true);

    const novaInvoice = await prisma.invoice.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, status: "OPEN" },
    });
    await marcarFaturaPaga(novaInvoice.id, ESTADO_INICIAL_ACAO, formData({}));
    const resultadoAnularPaga = await anularFatura(novaInvoice.id, ESTADO_INICIAL_ACAO, formData({}));
    expect(resultadoAnularPaga.success).toBe(false);
  });
});
