import { describe, test, expect, afterEach, vi } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";

// Mesma estratégia de mock de platform-cobranca.test.ts/platform-plans.test.ts.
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
import { marcarEtapaOnboarding, marcarDominioNaoAplicavel } from "@/app/platform/organizations/[id]/onboarding-actions";
import { resolverOnboarding } from "@/lib/platform/onboarding";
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

describe("Fase 151.4 — marcarEtapaOnboarding", () => {
  let operadorId: string | undefined;
  let cenario: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenario = undefined;
  });

  test("FA) marca treinamento_cliente como concluído, com observação, e aparece em resolverOnboarding", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    const antes = await resolverOnboarding(cenario.organization.id);
    expect(antes.itens.find((i) => i.chave === "treinamento_cliente")?.status).toBe("PENDENTE");

    const resultado = await marcarEtapaOnboarding(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ chave: "treinamento_cliente", concluir: "true", observacoes: "Treinamento feito via Zoom." })
    );
    expect(resultado.success).toBe(true);

    const depois = await resolverOnboarding(cenario.organization.id);
    expect(depois.itens.find((i) => i.chave === "treinamento_cliente")?.status).toBe("CONCLUIDO");

    const linha = await prisma.onboardingManualStep.findUniqueOrThrow({
      where: { organizationId_chave: { organizationId: cenario.organization.id, chave: "treinamento_cliente" } },
    });
    expect(linha.observacoes).toBe("Treinamento feito via Zoom.");
    expect(linha.platformOperatorId).toBe(operador.id);
  });

  test("FB) reabrir uma etapa já concluída limpa concluidoEm (não marca como concluído pra sempre)", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    await marcarEtapaOnboarding(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ chave: "implantacao_concluida", concluir: "true" })
    );
    expect((await resolverOnboarding(cenario.organization.id)).statusImplantacao).toBe("CONCLUIDA");

    await marcarEtapaOnboarding(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ chave: "implantacao_concluida", concluir: "false" })
    );
    const depois = await resolverOnboarding(cenario.organization.id);
    expect(depois.itens.find((i) => i.chave === "implantacao_concluida")?.status).toBe("PENDENTE");
    expect(depois.statusImplantacao).not.toBe("CONCLUIDA");
  });

  test("FC) chave fora da allowlist é rejeitada, inclusive dominio_personalizado (tem action própria)", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    const resultado = await marcarEtapaOnboarding(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ chave: "dominio_personalizado", concluir: "true" })
    );
    expect(resultado.success).toBe(false);
  });

  test("FD) sem sessão de Platform Operator, a action redireciona (sem alterar nada)", async () => {
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    mockAuth.mockResolvedValue(null);

    await expect(
      marcarEtapaOnboarding(
        cenario.organization.id,
        ESTADO_INICIAL_ACAO,
        formData({ chave: "treinamento_cliente", concluir: "true" })
      )
    ).rejects.toThrow("NEXT_REDIRECT");

    const linha = await prisma.onboardingManualStep.findUnique({
      where: { organizationId_chave: { organizationId: cenario.organization.id, chave: "treinamento_cliente" } },
    });
    expect(linha).toBeNull();
  });
});

describe("Fase 151.4 — marcarDominioNaoAplicavel", () => {
  let operadorId: string | undefined;
  let cenario: Awaited<ReturnType<typeof criarCenario>> | undefined;
  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    if (operadorId) await destruirPlatformOperator(operadorId);
    operadorId = undefined;
    cenario = undefined;
  });

  test("FE) marcar como não aplicável tira as 3 etapas de domínio do percentual de conclusão", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });

    const antes = await resolverOnboarding(cenario.organization.id);
    expect(antes.itens.find((i) => i.chave === "dominio_cadastrado")?.aplicavel).toBe(true);

    const resultado = await marcarDominioNaoAplicavel(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ naoAplicavel: "true" })
    );
    expect(resultado.success).toBe(true);

    const depois = await resolverOnboarding(cenario.organization.id);
    expect(depois.itens.find((i) => i.chave === "dominio_cadastrado")?.aplicavel).toBe(false);
    expect(depois.itens.find((i) => i.chave === "dns_configurado")?.aplicavel).toBe(false);
    expect(depois.itens.find((i) => i.chave === "dominio_verificado")?.aplicavel).toBe(false);
    expect(depois.itens.find((i) => i.chave === "https_ativo")?.aplicavel).toBe(false);
    expect(depois.percentualConclusao).toBeGreaterThan(antes.percentualConclusao);
  });

  test("FF) organização com domínio CUSTOM já cadastrado não pode ser marcada como não aplicável", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    cenario = await criarCenario({ isTrial: false, priceMonthlyCents: 10000 });
    await prisma.organizationDomain.create({
      data: {
        organizationId: cenario.organization.id,
        hostname: `teste-151-4-${cenario.organization.id}.exemplo.invalid`,
        type: "CUSTOM",
        status: "PENDING",
        verificationToken: `tok-${cenario.organization.id}`,
      },
    });

    const resultado = await marcarDominioNaoAplicavel(
      cenario.organization.id,
      ESTADO_INICIAL_ACAO,
      formData({ naoAplicavel: "true" })
    );
    expect(resultado.success).toBe(false);

    const depois = await resolverOnboarding(cenario.organization.id);
    expect(depois.itens.find((i) => i.chave === "dominio_cadastrado")?.aplicavel).toBe(true);
  });
});
