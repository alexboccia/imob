import { describe, test, expect, afterEach, vi } from "vitest";
import { criarCenario } from "@/test/fixtures";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { auth } from "@/lib/auth";
import {
  salvarIntegracao,
  buscarIntegracoesOrganizacao,
} from "@/app/app/configuracoes/integracoes-actions";

// Fase 148 — validação de segurança solicitada antes do deploy: nenhum
// portal sem especificação pública pode ser habilitado mesmo por um
// POST direto (não só pelo toggle desabilitado na UI), e só papéis
// administrativos podem alterar a configuração.

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

function autenticarComo(cenario: Cenario) {
  vi.mocked(auth).mockResolvedValue({
    user: {
      id: cenario.usuario.id,
      organizationId: cenario.organization.id,
      organizationMemberId: cenario.membro.id,
    },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
}

function formulario(campos: Record<string, string>): FormData {
  const fd = new FormData();
  for (const [chave, valor] of Object.entries(campos)) fd.set(chave, valor);
  return fd;
}

describe("salvarIntegracao — segurança", () => {
  let cenario: Cenario | undefined;

  afterEach(async () => {
    vi.mocked(auth).mockReset();
    if (cenario) await cenario.destruir();
    cenario = undefined;
  });

  test("não é possível habilitar Buskaza via POST direto, mesmo burlando o toggle desabilitado da UI", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    autenticarComo(cenario);

    const estado = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "BUSKAZA", enabled: "on" })
    );
    expect(estado.success).toBe(false);

    const integracoes = await buscarIntegracoesOrganizacao(cenario.organization.id);
    expect(integracoes.find((i) => i.provider === "BUSKAZA")?.enabled).toBe(false);
  });

  test("não é possível habilitar Deztop via POST direto", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    autenticarComo(cenario);

    const estado = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "DEZTOP", enabled: "on" })
    );
    expect(estado.success).toBe(false);
  });

  test("BROKER não pode alterar a configuração de integrações", async () => {
    cenario = await criarCenario({ role: "BROKER" });
    autenticarComo(cenario);

    const estado = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on" })
    );
    expect(estado.success).toBe(false);

    const integracoes = await buscarIntegracoesOrganizacao(cenario.organization.id);
    expect(integracoes.find((i) => i.provider === "CRECI")?.enabled).toBe(false);
  });

  test("OWNER consegue habilitar um portal com especificação pública (CRECI)", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    autenticarComo(cenario);

    const estado = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on", creci: "123456-F" })
    );
    expect(estado.success).toBe(true);
    // A URL recém-gerada vem num campo próprio (urlFeedGerada), não
    // embutida em `message` — é o que o componente usa pra mostrar um
    // bloco persistente/copiável em vez de um toast que desaparece
    // sozinho antes de dar tempo de copiar o link com o segredo.
    expect(estado.urlFeedGerada).toContain("/api/integracoes/feed/CRECI/");
    expect(estado.message).not.toContain("http");

    const integracoes = await buscarIntegracoesOrganizacao(cenario.organization.id);
    const creci = integracoes.find((i) => i.provider === "CRECI");
    expect(creci?.enabled).toBe(true);
    expect(creci?.temToken).toBe(true);
  });

  test("salvar sem rotacionar o token não retorna urlFeedGerada — a URL já foi mostrada antes", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    autenticarComo(cenario);

    await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on", creci: "123456-F" })
    );

    const estadoSalvarDeNovo = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on", creci: "654321-F" })
    );
    expect(estadoSalvarDeNovo.success).toBe(true);
    expect(estadoSalvarDeNovo.urlFeedGerada).toBeUndefined();
  });

  test("rotacionar o token gera uma nova urlFeedGerada", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    autenticarComo(cenario);

    const primeira = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on", creci: "123456-F" })
    );

    const rotacionada = await salvarIntegracao(
      undefined as never,
      formulario({ provider: "CRECI", enabled: "on", creci: "123456-F", rotacionarToken: "on" })
    );
    expect(rotacionada.urlFeedGerada).toContain("/api/integracoes/feed/CRECI/");
    expect(rotacionada.urlFeedGerada).not.toBe(primeira.urlFeedGerada);
  });

  test("toda integração nova começa desabilitada por padrão — habilitar é sempre um ato explícito", async () => {
    cenario = await criarCenario({ role: "OWNER" });
    const integracoes = await buscarIntegracoesOrganizacao(cenario.organization.id);
    expect(integracoes.every((i) => i.enabled === false)).toBe(true);
  });
});
