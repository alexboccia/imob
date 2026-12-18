import { describe, test, expect } from "vitest";
import { limparCookiesGoogleAnalytics } from "@/lib/limpar-cookies-google-analytics";

// Fake mínimo de document.cookie: um navegador de verdade expõe `cookie`
// como string agregada de todos os pares nome=valor (leitura) e aceita
// escritas de UM cookie por vez (com expires/domain/path), que o
// navegador funde no jar real. Esta fake replica só o suficiente pra
// testar "o nome certo foi alvo de uma escrita de expiração" — não
// emula domain/path scoping de verdade (isso só um navegador real faz).
function cookieJarFalso(iniciais: Record<string, string>) {
  const jar = new Map(Object.entries(iniciais));
  const escritas: string[] = [];
  const doc = {
    get cookie() {
      return [...jar.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
    },
    set cookie(descritor: string) {
      escritas.push(descritor);
      const [par] = descritor.split(";");
      const [nome] = par.split("=");
      if (descritor.includes("expires=Thu, 01 Jan 1970")) {
        jar.delete(nome.trim());
      }
    },
  };
  return { doc, escritas };
}

describe("limparCookiesGoogleAnalytics", () => {
  test("remove _ga e _ga_XXXXXXX, ignora cookies não relacionados", () => {
    const { doc, escritas } = cookieJarFalso({
      _ga: "GA1.1.123.456",
      _ga_ABC123XYZ0: "GS1.1.1.1",
      outro_cookie: "valor-qualquer",
    });

    const removidos = limparCookiesGoogleAnalytics({ doc, hostname: "syntaks.com.br" });

    expect(removidos.sort()).toEqual(["_ga", "_ga_ABC123XYZ0"]);
    expect(doc.cookie).toBe("outro_cookie=valor-qualquer");
    expect(escritas.length).toBeGreaterThan(0);
  });

  test("tenta o host exato, com e sem domain= explícito — nunca um domínio raiz adivinhado", () => {
    const { doc, escritas } = cookieJarFalso({ _ga: "GA1.1.1.1" });

    limparCookiesGoogleAnalytics({ doc, hostname: "demo.syntaks.com.br" });

    expect(escritas.some((e) => e.includes("domain=demo.syntaks.com.br"))).toBe(true);
    expect(escritas.some((e) => e.includes("domain=.demo.syntaks.com.br"))).toBe(true);
    // Nunca ".com.br" nem ".syntaks.com.br" — ver comentário na
    // implementação sobre por que adivinhar isso é pior que não tentar.
    expect(escritas.some((e) => e.includes("domain=.com.br"))).toBe(false);
    expect(escritas.some((e) => e.includes("domain=.syntaks.com.br"))).toBe(false);
    // Sem domain= nenhum também (host atual implícito) — cobre o caso
    // mais comum na prática (Cookie Domain "auto" sem alargamento).
    expect(escritas.some((e) => !e.includes("domain="))).toBe(true);
  });

  test("nenhum cookie _ga presente: não escreve nada, retorna lista vazia", () => {
    const { doc, escritas } = cookieJarFalso({ outro: "x" });

    const removidos = limparCookiesGoogleAnalytics({ doc, hostname: "syntaks.com.br" });

    expect(removidos).toEqual([]);
    expect(escritas).toEqual([]);
  });

  test("exatamente 3 tentativas por cookie: sem domain, host exato, .host", () => {
    const { doc, escritas } = cookieJarFalso({ _ga: "x" });

    limparCookiesGoogleAnalytics({ doc, hostname: "syntaks.com.br" });

    expect(escritas).toHaveLength(3);
  });
});
