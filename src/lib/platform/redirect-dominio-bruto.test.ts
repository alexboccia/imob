import { describe, test, expect, afterEach, vi } from "vitest";
import type { NextRequest } from "next/server";
import { resolverRedirectDominioBruto } from "./redirect-dominio-bruto";

// =======================================================================
// Redirect do domínio bruto da DigitalOcean (ex: imob-f4vb3.ondigitalocean
// .app) pro domínio canônico (NEXT_PUBLIC_SITE_URL) — a correção depois
// do incidente em que o painel inteiro ficava igualmente acessível por
// dois domínios diferentes, inclusive após login.
// =======================================================================

function requisicaoFalsa(host: string | null, pathname: string, search = ""): NextRequest {
  return {
    headers: new Headers(host ? { host } : {}),
    nextUrl: { pathname, search },
  } as unknown as NextRequest;
}

const ORIGINAL_SITE_URL = process.env.NEXT_PUBLIC_SITE_URL;

afterEach(() => {
  vi.unstubAllEnvs();
  if (ORIGINAL_SITE_URL === undefined) delete process.env.NEXT_PUBLIC_SITE_URL;
  else process.env.NEXT_PUBLIC_SITE_URL = ORIGINAL_SITE_URL;
});

describe("resolverRedirectDominioBruto", () => {
  test("host *.ondigitalocean.app redireciona 308 pro domínio canônico, preservando path e query", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://demo.syntaks.com.br");
    const req = requisicaoFalsa("imob-f4vb3.ondigitalocean.app", "/app/clientes", "?pagina=2");

    const resposta = resolverRedirectDominioBruto(req);

    expect(resposta).toBeDefined();
    expect(resposta!.status).toBe(308);
    expect(resposta!.headers.get("location")).toBe(
      "https://demo.syntaks.com.br/app/clientes?pagina=2"
    );
  });

  test("host ondigitalocean.app (sem subdomínio) também redireciona", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://demo.syntaks.com.br");
    const req = requisicaoFalsa("ondigitalocean.app", "/platform/login");

    const resposta = resolverRedirectDominioBruto(req);

    expect(resposta?.headers.get("location")).toBe("https://demo.syntaks.com.br/platform/login");
  });

  test("host já é o canônico: nunca redireciona (evita loop)", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://demo.syntaks.com.br");
    const req = requisicaoFalsa("demo.syntaks.com.br", "/app");

    expect(resolverRedirectDominioBruto(req)).toBeUndefined();
  });

  test("NEXT_PUBLIC_SITE_URL não configurado: nunca redireciona (fail-safe, nunca quebra acesso)", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    const req = requisicaoFalsa("imob-f4vb3.ondigitalocean.app", "/app");

    expect(resolverRedirectDominioBruto(req)).toBeUndefined();
  });

  test("NEXT_PUBLIC_SITE_URL aponta pro próprio host da DO: nunca redireciona (evita loop)", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://imob-f4vb3.ondigitalocean.app");
    const req = requisicaoFalsa("imob-f4vb3.ondigitalocean.app", "/app");

    expect(resolverRedirectDominioBruto(req)).toBeUndefined();
  });

  test("host sem relação nenhuma com ondigitalocean.app: nunca redireciona", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://demo.syntaks.com.br");
    const req = requisicaoFalsa("www.imobiliariacliente.com.br", "/app");

    expect(resolverRedirectDominioBruto(req)).toBeUndefined();
  });

  test("sem header Host: nunca redireciona (nunca lança)", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "https://demo.syntaks.com.br");
    const req = requisicaoFalsa(null, "/app");

    expect(resolverRedirectDominioBruto(req)).toBeUndefined();
  });
});
