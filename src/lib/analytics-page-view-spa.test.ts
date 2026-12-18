import { describe, test, expect } from "vitest";
import { pushPageViewSpa, EVENTO_PAGE_VIEW_SPA, urlSemQueryNemFragmento } from "@/lib/analytics-page-view-spa";

function janelaFalsa() {
  return {} as { dataLayer?: unknown[] };
}

describe("pushPageViewSpa", () => {
  test("empilha o evento com os dados da página", () => {
    const janela = janelaFalsa();
    pushPageViewSpa(
      {
        pagePath: "/planos",
        pageLocation: "https://syntaks.com.br/planos",
        pageTitle: "Planos — Syntaks",
        pageReferrer: "https://syntaks.com.br/",
      },
      janela,
    );
    expect(janela.dataLayer).toEqual([
      {
        event: EVENTO_PAGE_VIEW_SPA,
        pagePath: "/planos",
        pageLocation: "https://syntaks.com.br/planos",
        pageTitle: "Planos — Syntaks",
        pageReferrer: "https://syntaks.com.br/",
      },
    ]);
  });

  test("nunca usa o nome reservado 'page_view'", () => {
    expect(EVENTO_PAGE_VIEW_SPA).not.toBe("page_view");
  });

  test("cria dataLayer se ainda não existir, sem apagar o que já havia", () => {
    const janela = janelaFalsa();
    janela.dataLayer = ["evento-anterior"];
    pushPageViewSpa(
      { pagePath: "/", pageLocation: "https://syntaks.com.br/", pageTitle: "Home", pageReferrer: "" },
      janela,
    );
    expect(janela.dataLayer[0]).toBe("evento-anterior");
    expect(janela.dataLayer).toHaveLength(2);
  });
});

describe("urlSemQueryNemFragmento", () => {
  test("remove query string", () => {
    expect(urlSemQueryNemFragmento("https://syntaks.com.br/planos?email=teste@exemplo.com")).toBe(
      "https://syntaks.com.br/planos",
    );
  });

  test("remove fragmento", () => {
    expect(urlSemQueryNemFragmento("https://syntaks.com.br/planos#secao")).toBe(
      "https://syntaks.com.br/planos",
    );
  });

  test("remove query string e fragmento juntos", () => {
    expect(urlSemQueryNemFragmento("https://syntaks.com.br/planos?nome=Fulano#secao")).toBe(
      "https://syntaks.com.br/planos",
    );
  });

  test("preserva URL que já não tem query nem fragmento", () => {
    expect(urlSemQueryNemFragmento("https://syntaks.com.br/politica-de-cookies")).toBe(
      "https://syntaks.com.br/politica-de-cookies",
    );
  });

  test("preserva a raiz", () => {
    expect(urlSemQueryNemFragmento("https://syntaks.com.br/")).toBe("https://syntaks.com.br/");
  });

  test("devolve a entrada original se não for uma URL válida", () => {
    expect(urlSemQueryNemFragmento("não-é-uma-url")).toBe("não-é-uma-url");
  });
});
