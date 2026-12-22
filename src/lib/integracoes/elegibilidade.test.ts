import { describe, test, expect } from "vitest";
import { avaliarElegibilidade } from "./elegibilidade";
import type { ImovelParaFeed } from "./imovel-para-feed";

function imovelBase(overrides: Partial<ImovelParaFeed> = {}): ImovelParaFeed {
  return {
    id: "imovel-1",
    title: "Apartamento de teste",
    description: "Descrição",
    type: "Apartamento",
    purpose: "SALE",
    status: "AVAILABLE",
    archivedAt: null,
    zipCode: "01000-000",
    street: "Rua X",
    number: "10",
    complement: null,
    neighborhood: "Bairro",
    city: "Cidade",
    state: "SP",
    latitude: null,
    longitude: null,
    price: 500_000 as unknown as ImovelParaFeed["price"],
    rentPrice: null,
    condoFee: null,
    propertyTax: null,
    totalArea: 70,
    privateArea: 60,
    bedrooms: 2,
    suites: 0,
    bathrooms: 1,
    parkingSpots: 1,
    media: [{ url: "https://example.invalid/foto.jpg", isCover: true }],
    ...overrides,
  };
}

describe("avaliarElegibilidade", () => {
  test("imóvel completo é elegível pro VRSync (EIMOVEL)", () => {
    expect(avaliarElegibilidade(imovelBase(), "EIMOVEL").elegivel).toBe(true);
  });

  test("imóvel completo é elegível pro CRECI", () => {
    expect(avaliarElegibilidade(imovelBase(), "CRECI").elegivel).toBe(true);
  });

  test("Buskaza/Deztop nunca são elegíveis — sem especificação pública de formato", () => {
    expect(avaliarElegibilidade(imovelBase(), "BUSKAZA").elegivel).toBe(false);
    expect(avaliarElegibilidade(imovelBase(), "DEZTOP").elegivel).toBe(false);
  });

  test("VRSync (EIMOVEL/Loft) rejeita imóvel só de aluguel — portal só aceita venda", () => {
    const resultado = avaliarElegibilidade(
      imovelBase({ purpose: "RENT", price: null, rentPrice: 3000 as unknown as ImovelParaFeed["rentPrice"] }),
      "EIMOVEL"
    );
    expect(resultado.elegivel).toBe(false);
    expect(resultado.camposPendentes.join(" ")).toContain("só aceita imóveis à venda");
  });

  test("CRECI aceita imóvel só de aluguel", () => {
    const resultado = avaliarElegibilidade(
      imovelBase({ purpose: "RENT", price: null, rentPrice: 3000 as unknown as ImovelParaFeed["rentPrice"] }),
      "CRECI"
    );
    expect(resultado.elegivel).toBe(true);
  });

  test("tipo sem mapeamento conhecido fica pendente", () => {
    const resultado = avaliarElegibilidade(imovelBase({ type: "Hangar Espacial" }), "EIMOVEL");
    expect(resultado.elegivel).toBe(false);
    expect(resultado.camposPendentes.join(" ")).toContain("sem mapeamento");
  });

  test("sem endereço, CEP, área ou foto acumula todas as pendências", () => {
    const resultado = avaliarElegibilidade(
      imovelBase({
        street: null,
        number: null,
        zipCode: null,
        totalArea: null,
        privateArea: null,
        media: [],
      }),
      "EIMOVEL"
    );
    expect(resultado.elegivel).toBe(false);
    expect(resultado.camposPendentes).toEqual(
      expect.arrayContaining(["endereço (rua e número)", "CEP", "área", "ao menos uma foto"])
    );
  });
});
