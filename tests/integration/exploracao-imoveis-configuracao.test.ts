import { describe, test, expect, afterEach, vi } from "vitest";

// vi.fn() sem tipo inferido do `auth` real (vi.hoisted, mesmo padrão de
// organization-delecao.test.ts) — mockResolvedValue(null) não bate com
// o retorno estrito de `auth`, e isto evita o erro de tipo sem precisar
// de `as any` espalhado pelos testes.
const mockAuth = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", () => ({ auth: mockAuth }));
vi.mock("next/headers", () => ({ headers: vi.fn(async () => new Headers()) }));
vi.mock("next/cache", () => ({
  unstable_cache:
    <T extends (...args: never[]) => unknown>(fn: T) =>
    (...args: Parameters<T>) =>
      fn(...args),
  revalidatePath: vi.fn(),
  updateTag: vi.fn(),
}));

class RedirecionouError extends Error {
  constructor(public destino: string) {
    super(`redirect:${destino}`);
  }
}
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new RedirecionouError(destino);
  },
}));

import { prisma } from "@/lib/prisma";
import { requireOrganizationId } from "@/lib/tenant";
import { criarCenario } from "@/test/fixtures";
import type { OrganizationRole } from "@/generated/prisma/client";
import { salvarConfiguracaoExploracaoImoveis } from "@/app/app/configuracoes/exploracao-imoveis-actions";
import { buscarConfiguracaoExploracaoImoveis } from "@/lib/exploracao-imoveis";

// requireOrganizationId lê o organizationId do token de sessão mockado
// abaixo (mesmo contrato de outros testes de action desta suíte — ver
// assinatura.test.ts) — nunca de um cabeçalho ou contexto separado.
vi.mock("@/lib/tenant", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/lib/tenant")>();
  return { ...original, requireOrganizationId: vi.fn() };
});

type Cenario = Awaited<ReturnType<typeof criarCenario>>;
const cenarios: Cenario[] = [];

afterEach(async () => {
  mockAuth.mockReset();
  while (cenarios.length) await cenarios.pop()!.destruir();
});

async function autenticarComo(cenario: Cenario, role: OrganizationRole = "OWNER") {
  await prisma.organizationMember.updateMany({
    where: { id: cenario.membro.id, organizationId: cenario.organization.id },
    data: { role },
  });
  vi.mocked(requireOrganizationId).mockResolvedValue(cenario.organization.id);
  mockAuth.mockResolvedValue({
    user: {
      id: cenario.usuario.id,
      organizationId: cenario.organization.id,
      organizationMemberId: cenario.membro.id,
      role,
      emitidaEm: Math.floor(Date.now() / 1000),
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
}

function formData(campos: Record<string, string | string[]>): FormData {
  const fd = new FormData();
  for (const [chave, valor] of Object.entries(campos)) {
    for (const v of Array.isArray(valor) ? valor : [valor]) fd.append(chave, v);
  }
  return fd;
}

describe("Fase 146 — salvarConfiguracaoExploracaoImoveis (integração, banco real)", () => {
  async function novoCenario() {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    return cenario;
  }

  test("nasce desligada, sem categoria nenhuma", async () => {
    const cenario = await novoCenario();
    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config).toEqual({ ativo: false, categorias: [] });
  });

  test("ativa com múltiplas categorias e persiste na ordem do catálogo, não na ordem de clique", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario);

    const resultado = await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({
        exploreImoveisEnabled: "on",
        // ordem de clique embaralhada de propósito
        exploreImoveisCategorias: ["tipos", "bairros"],
      })
    );
    expect(resultado.success).toBe(true);

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.ativo).toBe(true);
    // Ordem do catálogo (CATEGORIAS_EXPLORACAO_VALIDAS): bairros antes de tipos.
    expect(config.categorias).toEqual(["bairros", "tipos"]);
  });

  test("ativar sem nenhuma categoria marcada é recusado, nada é persistido", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario);

    const resultado = await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisEnabled: "on" })
    );
    expect(resultado.success).toBe(false);

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.ativo).toBe(false);
  });

  test("categoria fora do catálogo (vinda de um formulário adulterado) é ignorada silenciosamente", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario);

    const resultado = await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({
        exploreImoveisEnabled: "on",
        exploreImoveisCategorias: ["bairros", "categoria-inventada"],
      })
    );
    expect(resultado.success).toBe(true);

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.categorias).toEqual(["bairros"]);
  });

  test("desativa preservando as categorias já marcadas (reativar depois não perde a seleção)", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario);

    await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisEnabled: "on", exploreImoveisCategorias: ["cidades"] })
    );
    await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisCategorias: ["cidades"] }) // switch OFF: campo ausente
    );

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.ativo).toBe(false);
    expect(config.categorias).toEqual(["cidades"]);
  });

  test("sem sessão, redireciona para o login e não grava nada", async () => {
    const cenario = await novoCenario();
    mockAuth.mockResolvedValue(null);

    await expect(
      salvarConfiguracaoExploracaoImoveis(
        { success: false },
        formData({ exploreImoveisEnabled: "on", exploreImoveisCategorias: ["bairros"] })
      )
    ).rejects.toThrow("redirect:/app/login");

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.ativo).toBe(false);
  });

  test("papel sem gestão de configurações (BROKER) é recusado", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario, "BROKER");

    const resultado = await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisEnabled: "on", exploreImoveisCategorias: ["bairros"] })
    );
    expect(resultado.success).toBe(false);

    const config = await buscarConfiguracaoExploracaoImoveis(cenario.organization.id);
    expect(config.ativo).toBe(false);
  });

  test("isolamento multi-tenant: salvar numa organização nunca altera a configuração de outra", async () => {
    const cenarioA = await novoCenario();
    const cenarioB = await novoCenario();
    await autenticarComo(cenarioA);

    await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisEnabled: "on", exploreImoveisCategorias: ["bairros"] })
    );

    const configB = await buscarConfiguracaoExploracaoImoveis(cenarioB.organization.id);
    expect(configB).toEqual({ ativo: false, categorias: [] });
  });

  test("auditoria registra o antes e o depois", async () => {
    const cenario = await novoCenario();
    await autenticarComo(cenario);

    await salvarConfiguracaoExploracaoImoveis(
      { success: false },
      formData({ exploreImoveisEnabled: "on", exploreImoveisCategorias: ["bairros", "cidades"] })
    );

    const log = await prisma.activityLog.findFirst({
      where: { organizationId: cenario.organization.id, action: "explore_imoveis_settings_updated" },
      orderBy: { createdAt: "desc" },
    });
    expect(log).not.toBeNull();
    const payload = log?.payload as Record<string, unknown>;
    expect(payload.exploreImoveisEnabledAntes).toBe(false);
    expect(payload.exploreImoveisEnabledDepois).toBe(true);
    expect(payload.exploreImoveisCategoriasDepois).toBe("bairros,cidades");
  });
});
