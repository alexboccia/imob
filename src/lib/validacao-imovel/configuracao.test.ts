import { describe, test, expect } from "vitest";
import {
  validarPeriodicidadeDias,
  validarPrazoLembrete,
  PERIODICIDADE_MINIMA_DIAS,
  PERIODICIDADE_MAXIMA_DIAS,
} from "./configuracao";

describe("validarPeriodicidadeDias", () => {
  test("aceita o mínimo e o máximo do intervalo", () => {
    expect(validarPeriodicidadeDias(PERIODICIDADE_MINIMA_DIAS)).toEqual({ ok: true, valor: 30 });
    expect(validarPeriodicidadeDias(PERIODICIDADE_MAXIMA_DIAS)).toEqual({ ok: true, valor: 180 });
  });

  test("aceita qualquer inteiro intermediário — não é um enum fechado", () => {
    for (const valor of [45, 75, 100, 150]) {
      expect(validarPeriodicidadeDias(valor)).toEqual({ ok: true, valor });
    }
  });

  test("rejeita um dia abaixo do mínimo", () => {
    const r = validarPeriodicidadeDias(29);
    expect(r.ok).toBe(false);
  });

  test("rejeita um dia acima do máximo", () => {
    const r = validarPeriodicidadeDias(181);
    expect(r.ok).toBe(false);
  });

  test("rejeita decimais", () => {
    expect(validarPeriodicidadeDias(45.5).ok).toBe(false);
  });

  test("rejeita entradas não numéricas", () => {
    expect(validarPeriodicidadeDias("45" as unknown as number).ok).toBe(false);
    expect(validarPeriodicidadeDias(null as unknown as number).ok).toBe(false);
    expect(validarPeriodicidadeDias(undefined as unknown as number).ok).toBe(false);
    expect(validarPeriodicidadeDias(Number.NaN).ok).toBe(false);
    expect(validarPeriodicidadeDias(Number.POSITIVE_INFINITY).ok).toBe(false);
  });
});

describe("validarPrazoLembrete", () => {
  test("aceita exatamente 7 ou 15", () => {
    expect(validarPrazoLembrete(7)).toEqual({ ok: true, valor: 7 });
    expect(validarPrazoLembrete(15)).toEqual({ ok: true, valor: 15 });
  });

  test("rejeita qualquer outro valor", () => {
    for (const valor of [0, 1, 10, 14, 16, 30, -7]) {
      expect(validarPrazoLembrete(valor).ok).toBe(false);
    }
  });
});
