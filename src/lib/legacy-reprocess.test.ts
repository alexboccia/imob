import { describe, test, expect, afterEach } from "vitest";
import { reprocessamentoLegadoHabilitado, classificarMidiaPorExtensao } from "@/lib/legacy-reprocess";

describe("reprocessamentoLegadoHabilitado", () => {
  afterEach(() => {
    delete process.env.LEGACY_REPROCESS_ENABLED;
  });

  test("desabilitado por padrão (variável ausente)", () => {
    expect(reprocessamentoLegadoHabilitado()).toBe(false);
  });

  test("desabilitado para qualquer valor que não seja exatamente a string 'true'", () => {
    process.env.LEGACY_REPROCESS_ENABLED = "1";
    expect(reprocessamentoLegadoHabilitado()).toBe(false);
    process.env.LEGACY_REPROCESS_ENABLED = "yes";
    expect(reprocessamentoLegadoHabilitado()).toBe(false);
  });

  test("habilitado só com o valor exato 'true'", () => {
    process.env.LEGACY_REPROCESS_ENABLED = "true";
    expect(reprocessamentoLegadoHabilitado()).toBe(true);
  });
});

describe("classificarMidiaPorExtensao", () => {
  test("classifica por extensão .webp vs. outras", () => {
    const resultado = classificarMidiaPorExtensao([
      "https://cdn/org/imoveis/1.webp",
      "https://cdn/org/imoveis/2.jpg",
      "https://cdn/org/imoveis/3.png",
      "https://cdn/org/imoveis/4.WEBP",
    ]);
    expect(resultado).toEqual({ totalFotos: 4, possivelmenteJaProcessadas: 2, possivelmenteLegadas: 2 });
  });

  test("lista vazia não lança e devolve zeros", () => {
    expect(classificarMidiaPorExtensao([])).toEqual({
      totalFotos: 0,
      possivelmenteJaProcessadas: 0,
      possivelmenteLegadas: 0,
    });
  });
});
