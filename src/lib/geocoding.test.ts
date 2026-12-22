import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";

// Mesma fronteira de teste de health.test.ts: mockamos as dependências
// (prisma, configuração de contato) e o `fetch` global — nenhum teste
// aqui faz chamada de rede real ao Nominatim.
vi.mock("@/lib/prisma", () => ({
  prisma: { organization: { findUnique: vi.fn() } },
}));
vi.mock("@/lib/tenant-context", () => ({
  withOrganization: vi.fn((_orgId: string, fn: () => unknown) => fn()),
}));
vi.mock("@/lib/configuracao-contato", () => ({
  buscarConfiguracaoContato: vi.fn(),
}));
vi.mock("@/lib/logger", () => ({
  logger: { warn: vi.fn(), info: vi.fn(), error: vi.fn(), debug: vi.fn() },
}));

import { prisma } from "@/lib/prisma";
import { buscarConfiguracaoContato } from "@/lib/configuracao-contato";
import { geocodificarEndereco, geocodificarSeNecessario } from "@/lib/geocoding";

const ORG_ID = "org-geocoding-teste";

beforeEach(() => {
  vi.mocked(prisma.organization.findUnique).mockResolvedValue({
    name: "Imobiliária Teste",
  } as never);
  vi.mocked(buscarConfiguracaoContato).mockResolvedValue({
    email: "contato@imobiliaria-teste.com.br",
  } as never);
  vi.stubGlobal("fetch", vi.fn());
  // geocodificarSeNecessario pula o Nominatim inteiro quando NODE_ENV é
  // "test" (ver comentário no próprio arquivo) — os testes abaixo que
  // exercitam essa função de verdade (não só o guard) revertem isso.
  vi.stubEnv("NODE_ENV", "production");
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function respostaFetch(corpo: unknown, ok = true) {
  return { ok, json: async () => corpo } as Response;
}

describe("geocodificarEndereco", () => {
  test("retorna null (não joga exceção) quando cidade e estado estão vazios", async () => {
    const resultado = await geocodificarEndereco(
      { logradouro: "", numero: "", bairro: "", cidade: "", estado: "" },
      ORG_ID
    );
    expect(resultado).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
  });

  test("acha coordenada na primeira tentativa (rua + número + cidade + estado)", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(
      respostaFetch([{ lat: "-23.55", lon: "-46.63" }])
    );
    const resultado = await geocodificarEndereco(
      {
        logradouro: "Rua Augusta",
        numero: "100",
        bairro: "Consolação",
        cidade: "São Paulo",
        estado: "SP",
      },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: -23.55, longitude: -46.63 });
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  test("cai pro nível mais genérico (bairro, depois só cidade) quando o mais específico não encontra nada", async () => {
    vi.mocked(fetch)
      .mockResolvedValueOnce(respostaFetch([])) // rua + número
      .mockResolvedValueOnce(respostaFetch([])) // rua
      .mockResolvedValueOnce(respostaFetch([])) // bairro
      .mockResolvedValueOnce(respostaFetch([{ lat: "-23.5", lon: "-46.6" }])); // cidade

    const resultado = await geocodificarEndereco(
      {
        logradouro: "Rua Inexistente XYZ",
        numero: "1",
        bairro: "Bairro Qualquer",
        cidade: "São Paulo",
        estado: "SP",
      },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: -23.5, longitude: -46.6 });
    expect(fetch).toHaveBeenCalledTimes(4);
  }, 10000);

  test("retorna null quando nenhum nível encontra o endereço", async () => {
    vi.mocked(fetch).mockResolvedValue(respostaFetch([]));
    const resultado = await geocodificarEndereco(
      { logradouro: "", numero: "", bairro: "", cidade: "Cidade Desconhecida", estado: "SP" },
      ORG_ID
    );
    expect(resultado).toBeNull();
  });

  test("joga exceção (não retorna null) quando o Nominatim falha de verdade — distinto de 'não encontrado'", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, json: async () => ({}) } as Response);
    await expect(
      geocodificarEndereco(
        { logradouro: "", numero: "", bairro: "", cidade: "São Paulo", estado: "SP" },
        ORG_ID
      )
    ).rejects.toThrow();
  });

  test("usa e-mail de contato real no User-Agent quando configurado, nunca o domínio de exemplo padrão", async () => {
    vi.mocked(buscarConfiguracaoContato).mockResolvedValue({
      email: "contato@example.com",
    } as never);
    vi.mocked(fetch).mockResolvedValueOnce(respostaFetch([{ lat: "1", lon: "2" }]));
    await geocodificarEndereco(
      { logradouro: "", numero: "", bairro: "", cidade: "São Paulo", estado: "SP" },
      ORG_ID
    );
    const [, opcoes] = vi.mocked(fetch).mock.calls[0];
    const userAgent = (opcoes as RequestInit).headers as Record<string, string>;
    expect(userAgent["User-Agent"]).not.toContain("example.com");
  });
});

describe("geocodificarSeNecessario", () => {
  test("nunca chama o Nominatim quando NODE_ENV é 'test' (guard de ambiente)", async () => {
    vi.stubEnv("NODE_ENV", "test");
    const resultado = await geocodificarSeNecessario(
      { bairro: "Centro", cidade: "São Paulo", estado: "SP" },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: null, longitude: null });
    expect(fetch).not.toHaveBeenCalled();
  });

  test("nunca sobrescreve coordenada já existente — não chama o Nominatim", async () => {
    const resultado = await geocodificarSeNecessario(
      { latitude: -23.5, longitude: -46.6, bairro: "Centro", cidade: "São Paulo", estado: "SP" },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: -23.5, longitude: -46.6 });
    expect(fetch).not.toHaveBeenCalled();
  });

  test("geocodifica quando faltam as duas coordenadas", async () => {
    vi.mocked(fetch).mockResolvedValueOnce(respostaFetch([{ lat: "-23.5", lon: "-46.6" }]));
    const resultado = await geocodificarSeNecessario(
      { bairro: "Centro", cidade: "São Paulo", estado: "SP" },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: -23.5, longitude: -46.6 });
  });

  test("falha de geocodificação não derruba o chamador — retorna null/null, nunca joga", async () => {
    vi.mocked(fetch).mockResolvedValue({ ok: false, json: async () => ({}) } as Response);
    const resultado = await geocodificarSeNecessario(
      { bairro: "Centro", cidade: "São Paulo", estado: "SP" },
      ORG_ID
    );
    expect(resultado).toEqual({ latitude: null, longitude: null });
  });
});
