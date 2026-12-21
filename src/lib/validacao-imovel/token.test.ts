import { describe, test, expect, vi, afterEach } from "vitest";
import { createHash } from "node:crypto";

vi.mock("@/lib/prisma", () => ({ prisma: {} }));

const buscarHostnameCustomAtivoMock = vi.fn<(organizationId: string) => Promise<string | null>>();
vi.mock("@/lib/platform/organization-domain", () => ({
  buscarHostnameCustomAtivo: (organizationId: string) =>
    buscarHostnameCustomAtivoMock(organizationId),
}));

import { PUBLIC_ORG_SLUG } from "@/lib/site-url";
import {
  gerarTokenValidacao,
  hashTokenValidacao,
  expiracaoValidacao,
  urlPublicaValidacaoImovel,
} from "./token";

describe("token de validação — propriedades criptográficas", () => {
  test("reaproveita gerarTokenAcesso/hashToken (mesma garantia de entropia e irreversibilidade)", () => {
    const token = gerarTokenValidacao();
    expect(token).toHaveLength(43);
    expect(token).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(hashTokenValidacao(token)).toBe(createHash("sha256").update(token).digest("hex"));
  });

  test("tokens diferentes nunca colidem em 500 gerações", () => {
    const vistos = new Set<string>();
    for (let i = 0; i < 500; i++) vistos.add(gerarTokenValidacao());
    expect(vistos.size).toBe(500);
  });
});

describe("expiracaoValidacao", () => {
  afterEach(() => vi.useRealTimers());

  test("vale 21 dias", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-01-01T00:00:00.000Z"));
    expect(expiracaoValidacao().toISOString()).toBe("2026-01-22T00:00:00.000Z");
  });
});

describe("urlPublicaValidacaoImovel", () => {
  afterEach(() => {
    buscarHostnameCustomAtivoMock.mockReset();
  });

  test("usa o domínio próprio ATIVO quando existe", async () => {
    buscarHostnameCustomAtivoMock.mockResolvedValue("www.imobiliariaexemplo.com.br");
    const url = await urlPublicaValidacaoImovel({
      organizationId: "org-1",
      orgSlug: "exemplo",
      token: "abc123",
    });
    expect(url).toBe("https://www.imobiliariaexemplo.com.br/validar-imovel/abc123");
  });

  test("sem domínio próprio: cai no site padrão com o prefixo da organização", async () => {
    buscarHostnameCustomAtivoMock.mockResolvedValue(null);
    const anterior = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://demo.syntaks.com.br";
    try {
      const url = await urlPublicaValidacaoImovel({
        organizationId: "org-1",
        orgSlug: "outra-organizacao",
        token: "abc123",
      });
      expect(url).toBe("https://demo.syntaks.com.br/outra-organizacao/validar-imovel/abc123");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = anterior;
    }
  });

  test("organização principal (PUBLIC_ORG_SLUG) não leva prefixo na URL", async () => {
    buscarHostnameCustomAtivoMock.mockResolvedValue(null);
    const anteriorSite = process.env.NEXT_PUBLIC_SITE_URL;
    process.env.NEXT_PUBLIC_SITE_URL = "https://demo.syntaks.com.br";
    try {
      const url = await urlPublicaValidacaoImovel({
        organizationId: "org-1",
        orgSlug: PUBLIC_ORG_SLUG,
        token: "abc123",
      });
      expect(url).toBe("https://demo.syntaks.com.br/validar-imovel/abc123");
    } finally {
      process.env.NEXT_PUBLIC_SITE_URL = anteriorSite;
    }
  });

  test("o token bruto nunca aparece em nenhum outro lugar além do path final da URL", async () => {
    buscarHostnameCustomAtivoMock.mockResolvedValue(null);
    const url = await urlPublicaValidacaoImovel({
      organizationId: "org-1",
      orgSlug: "exemplo",
      token: "segredo-unico-xyz",
    });
    expect(url.split("segredo-unico-xyz")).toHaveLength(2);
  });
});
