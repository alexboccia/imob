import { describe, test, expect, afterEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";
import { calcularImpactoPreco, calcularImpactoLimite } from "@/lib/platform/impacto-comercial";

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
import {
  congelarPrecoEAtualizarCatalogo,
  aplicarPrecoAOrganizacoesSelecionadas,
} from "@/app/platform/plans/[id]/impacto-actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";

function formData(campos: Record<string, string | string[]>) {
  const fd = new FormData();
  for (const [chave, valor] of Object.entries(campos)) {
    if (Array.isArray(valor)) {
      for (const v of valor) fd.append(chave, v);
    } else {
      fd.set(chave, valor);
    }
  }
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

describe("Fase 152.4 — calcularImpactoPreco (só leitura)", () => {
  let cenarioSemOverride: Awaited<ReturnType<typeof criarCenario>> | null = null;
  let cenarioComOverride: Awaited<ReturnType<typeof criarCenario>> | null = null;

  afterEach(async () => {
    if (cenarioSemOverride) await cenarioSemOverride.destruir();
    if (cenarioComOverride) await cenarioComOverride.destruir();
    cenarioSemOverride = null;
    cenarioComOverride = null;
  });

  test("JA) organização sem override é projetada com o novo preço; com override permanece intocada", async () => {
    cenarioSemOverride = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.subscription.create({
      data: { organizationId: cenarioSemOverride.organization.id, planId: cenarioSemOverride.plano.id, status: "ACTIVE" },
    });

    // Segundo cenário cria outro PLANO — para testar override, preciso
    // de uma organização no MESMO plano do primeiro cenário.
    const segundaOrganizacao = await prisma.organization.create({
      data: {
        slug: `org-impacto-${cenarioSemOverride.organization.id}`,
        name: "Org com override (teste 152.4)",
        planId: cenarioSemOverride.plano.id,
        priceMonthlyCentsOverride: 7000,
      },
    });
    await prisma.subscription.create({
      data: { organizationId: segundaOrganizacao.id, planId: cenarioSemOverride.plano.id, status: "ACTIVE" },
    });

    const impacto = await calcularImpactoPreco(cenarioSemOverride.plano.id, 15000);
    expect(impacto.organizacoesComAssinaturaAtivaSemOverride).toBe(1);
    expect(impacto.organizacoesComAssinaturaAtivaComOverride).toBe(1);
    expect(impacto.mrrAtualCents).toBe(10000 + 7000);
    // Projetado: a sem-override passa a pagar o novo preço (15000); a
    // com-override continua em 7000 — override nunca muda sozinho.
    expect(impacto.mrrProjetadoCents).toBe(15000 + 7000);
    expect(impacto.organizacoesComCondicaoDiferenciada).toHaveLength(1);

    await prisma.subscription.deleteMany({ where: { organizationId: segundaOrganizacao.id } });
    await prisma.organization.delete({ where: { id: segundaOrganizacao.id } });
  });

  test("JB) calcularImpactoLimite lista só organizações SEM override que ultrapassam o novo limite", async () => {
    cenarioSemOverride = await criarCenario({ isTrial: false, priceMonthlyCents: 10000, limites: { PROPERTIES: 100 } });

    const impacto = await calcularImpactoLimite(cenarioSemOverride.plano.id, "PROPERTIES", 0);
    // Organização de teste não tem nenhum Property cadastrado — uso 0,
    // nunca acima de um novo limite de 0.
    expect(impacto.organizacoesAcimaDoNovoLimite).toHaveLength(0);
  });

  test("JC) organização com override para a feature nunca aparece como 'acima do limite'", async () => {
    cenarioSemOverride = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organizationLimitOverride.create({
      data: { organizationId: cenarioSemOverride.organization.id, feature: "PROPERTIES", limit: null },
    });

    const impacto = await calcularImpactoLimite(cenarioSemOverride.plano.id, "PROPERTIES", 0);
    expect(impacto.organizacoesAcimaDoNovoLimite.find((o) => o.id === cenarioSemOverride!.organization.id)).toBeUndefined();
  });
});

describe("Fase 152.4 — congelarPrecoEAtualizarCatalogo / aplicarPrecoAOrganizacoesSelecionadas", () => {
  let operadorId: string | undefined;
  let cenario: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenario = undefined;
  });

  test("JD) congelar preserva o preço antigo como override explícito e atualiza o catálogo", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    const resultado = await congelarPrecoEAtualizarCatalogo(
      cenario.plano.id,
      ESTADO_INICIAL_ACAO,
      formData({ novoPrecoCentsRaw: "150,00" })
    );
    expect(resultado.success).toBe(true);

    const org = await prisma.organization.findUniqueOrThrow({ where: { id: cenario.organization.id } });
    expect(org.priceMonthlyCentsOverride).toBe(10000); // preço antigo preservado
    const plano = await prisma.plan.findUniqueOrThrow({ where: { id: cenario.plano.id } });
    expect(plano.priceMonthlyCents).toBe(15000); // catálogo com o preço novo
  });

  test("JE) congelar NUNCA sobrescreve uma organização que já tinha override próprio", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organization.update({ where: { id: cenario.organization.id }, data: { priceMonthlyCentsOverride: 5000 } });

    await congelarPrecoEAtualizarCatalogo(cenario.plano.id, ESTADO_INICIAL_ACAO, formData({ novoPrecoCentsRaw: "150,00" }));

    const org = await prisma.organization.findUniqueOrThrow({ where: { id: cenario.organization.id } });
    expect(org.priceMonthlyCentsOverride).toBe(5000); // intocado
  });

  test("JF) aplicar a organizações selecionadas grava override só nas escolhidas, sem tocar o catálogo", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    const resultado = await aplicarPrecoAOrganizacoesSelecionadas(
      cenario.plano.id,
      ESTADO_INICIAL_ACAO,
      formData({ novoPrecoCentsRaw: "80,00", organizationIds: [cenario.organization.id] })
    );
    expect(resultado.success).toBe(true);

    const org = await prisma.organization.findUniqueOrThrow({ where: { id: cenario.organization.id } });
    expect(org.priceMonthlyCentsOverride).toBe(8000);
    const plano = await prisma.plan.findUniqueOrThrow({ where: { id: cenario.plano.id } });
    expect(plano.priceMonthlyCents).toBe(10000); // catálogo intocado
  });

  test("JG) organização de OUTRO plano não é afetada mesmo se o id for passado", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    const outroCenario = await criarCenario({ isTrial: false, priceMonthlyCents: 20000 });

    await aplicarPrecoAOrganizacoesSelecionadas(
      cenario.plano.id,
      ESTADO_INICIAL_ACAO,
      formData({ novoPrecoCentsRaw: "80,00", organizationIds: [outroCenario.organization.id] })
    );

    const orgDeOutroPlano = await prisma.organization.findUniqueOrThrow({ where: { id: outroCenario.organization.id } });
    expect(orgDeOutroPlano.priceMonthlyCentsOverride).toBeNull();

    await outroCenario.destruir();
  });
});
