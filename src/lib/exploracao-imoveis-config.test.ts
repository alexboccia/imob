import { describe, test, expect } from "vitest";
import { categoriaExploracaoValida, CATEGORIAS_EXPLORACAO_VALIDAS } from "@/lib/exploracao-imoveis-config";

describe("categoriaExploracaoValida", () => {
  test("aceita as 4 categorias do catálogo", () => {
    for (const categoria of CATEGORIAS_EXPLORACAO_VALIDAS) {
      expect(categoriaExploracaoValida(categoria)).toBe(true);
    }
  });

  test("recusa string fora do catálogo", () => {
    expect(categoriaExploracaoValida("imoveis-de-luxo")).toBe(false);
  });

  test("recusa valores não-string", () => {
    expect(categoriaExploracaoValida(1)).toBe(false);
    expect(categoriaExploracaoValida(null)).toBe(false);
    expect(categoriaExploracaoValida(undefined)).toBe(false);
    expect(categoriaExploracaoValida(["bairros"])).toBe(false);
  });
});
