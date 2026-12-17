import { describe, test, expect } from "vitest";
import { decidirRotaInstitucional } from "@/lib/platform/institucional-routing";

describe("decidirRotaInstitucional", () => {
  test("raiz reescreve para /institucional", () => {
    expect(decidirRotaInstitucional("/")).toEqual({ tipo: "rewrite", destino: "/institucional" });
  });

  test("/planos reescreve para /institucional/planos", () => {
    expect(decidirRotaInstitucional("/planos")).toEqual({
      tipo: "rewrite",
      destino: "/institucional/planos",
    });
  });

  test("/politica-de-privacidade reescreve para /institucional/politica-de-privacidade", () => {
    expect(decidirRotaInstitucional("/politica-de-privacidade")).toEqual({
      tipo: "rewrite",
      destino: "/institucional/politica-de-privacidade",
    });
  });

  test("/termos-de-uso reescreve para /institucional/termos-de-uso", () => {
    expect(decidirRotaInstitucional("/termos-de-uso")).toEqual({
      tipo: "rewrite",
      destino: "/institucional/termos-de-uso",
    });
  });

  test("/politica-de-cookies reescreve para /institucional/politica-de-cookies", () => {
    expect(decidirRotaInstitucional("/politica-de-cookies")).toEqual({
      tipo: "rewrite",
      destino: "/institucional/politica-de-cookies",
    });
  });

  test("qualquer outro caminho não é encontrado (lista fechada)", () => {
    expect(decidirRotaInstitucional("/imoveis")).toEqual({ tipo: "nao_encontrado" });
    expect(decidirRotaInstitucional("/corretores/abc")).toEqual({ tipo: "nao_encontrado" });
    expect(decidirRotaInstitucional("/institucional")).toEqual({ tipo: "nao_encontrado" });
    expect(decidirRotaInstitucional("/institucional/planos")).toEqual({ tipo: "nao_encontrado" });
  });
});
