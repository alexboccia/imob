import { describe, test, expect } from "vitest";
import {
  calcularProximaElegibilidade,
  dataReferenciaInicial,
  elegivelParaValidacao,
} from "./elegibilidade";

describe("calcularProximaElegibilidade", () => {
  test("soma a periodicidade à última validação concluída (exemplo do pedido)", () => {
    const ultimaValidacao = new Date("2026-01-10T12:00:00Z");
    const proxima = calcularProximaElegibilidade({
      ultimaValidacaoConcluida: ultimaValidacao,
      dataReferenciaInicial: new Date("2025-01-01T00:00:00Z"),
      periodicidadeDias: 45,
    });
    expect(proxima.toISOString()).toBe("2026-02-24T12:00:00.000Z");
  });

  test("nunca validado antes: usa a data de referência inicial", () => {
    const referencia = new Date("2026-01-01T00:00:00Z");
    const proxima = calcularProximaElegibilidade({
      ultimaValidacaoConcluida: null,
      dataReferenciaInicial: referencia,
      periodicidadeDias: 30,
    });
    expect(proxima.toISOString()).toBe("2026-01-31T00:00:00.000Z");
  });
});

describe("dataReferenciaInicial", () => {
  test("automação nunca ativada: usa o cadastro do imóvel", () => {
    const cadastro = new Date("2024-01-01T00:00:00Z");
    expect(dataReferenciaInicial({ createdAt: cadastro, automacaoAtivadaEm: null })).toEqual(
      cadastro
    );
  });

  test("imóvel antigo + automação ativada depois: usa a ativação (evita disparo em massa)", () => {
    const cadastro = new Date("2020-01-01T00:00:00Z");
    const ativacao = new Date("2026-01-01T00:00:00Z");
    expect(
      dataReferenciaInicial({ createdAt: cadastro, automacaoAtivadaEm: ativacao })
    ).toEqual(ativacao);
  });

  test("imóvel cadastrado DEPOIS da ativação: usa o cadastro", () => {
    const ativacao = new Date("2026-01-01T00:00:00Z");
    const cadastro = new Date("2026-03-01T00:00:00Z");
    expect(
      dataReferenciaInicial({ createdAt: cadastro, automacaoAtivadaEm: ativacao })
    ).toEqual(cadastro);
  });
});

describe("elegivelParaValidacao", () => {
  test("elegível exatamente na data e depois dela", () => {
    const proxima = new Date("2026-02-24T12:00:00Z");
    expect(elegivelParaValidacao({ proximaElegibilidade: proxima, agora: proxima })).toBe(true);
    expect(
      elegivelParaValidacao({
        proximaElegibilidade: proxima,
        agora: new Date("2026-02-25T00:00:00Z"),
      })
    ).toBe(true);
  });

  test("não elegível antes da data", () => {
    const proxima = new Date("2026-02-24T12:00:00Z");
    expect(
      elegivelParaValidacao({
        proximaElegibilidade: proxima,
        agora: new Date("2026-02-24T11:59:59Z"),
      })
    ).toBe(false);
  });
});
