import { describe, test, expect } from "vitest";
import { normalizar, detectarConflitos } from "./aprovacao";

// Só as funções PURAS (sem Prisma) de aprovacao.ts — o resto (revisarValidacao,
// que decide, aplica e audita numa transação real) está coberto por um
// script de verificação funcional contra o banco de desenvolvimento (ver
// RELATORIO.md da Fase 145), não por mock de Prisma: os cenários mais
// importantes (conflito de edição concorrente, aprovação parcial,
// rejeição nunca tocar o imóvel, status→Property.status, arquivamento em
// vez de exclusão) dependem de transação real e de leitura real do
// estado anterior — mockar isso tenderia a testar o mock, não o
// comportamento. Esta é uma dívida de teste reconhecida, não escondida.

describe("normalizar", () => {
  test("null e undefined viram null", () => {
    expect(normalizar(null)).toBeNull();
    expect(normalizar(undefined)).toBeNull();
  });

  test("Decimal do Prisma (objeto com toNumber) vira number", () => {
    const decimalFalso = { toNumber: () => 1234.5 };
    expect(normalizar(decimalFalso)).toBe(1234.5);
  });

  test("Date vira string ISO", () => {
    const data = new Date("2026-01-01T00:00:00.000Z");
    expect(normalizar(data)).toBe("2026-01-01T00:00:00.000Z");
  });

  test("number/string/boolean passam direto", () => {
    expect(normalizar(42)).toBe(42);
    expect(normalizar("texto")).toBe("texto");
    expect(normalizar(true)).toBe(true);
  });
});

describe("detectarConflitos", () => {
  test("sem divergência: nenhum conflito", () => {
    const snapshot = { price: 500000, bedrooms: 2 };
    const atual = { price: 500000, bedrooms: 2 };
    expect(detectarConflitos(snapshot, atual, ["price", "bedrooms"])).toEqual([]);
  });

  test("campo editado manualmente desde o snapshot vira conflito, com os dois valores", () => {
    const snapshot = { price: 500000 };
    const atual = { price: 520000 };
    const conflitos = detectarConflitos(snapshot, atual, ["price"]);
    expect(conflitos).toEqual([{ campo: "price", noSnapshot: 500000, atual: 520000 }]);
  });

  test("só verifica os campos pedidos — um 3º campo que mudou mas não está em `campos` não aparece", () => {
    const snapshot = { price: 500000, bedrooms: 2 };
    const atual = { price: 500000, bedrooms: 5 };
    expect(detectarConflitos(snapshot, atual, ["price"])).toEqual([]);
  });

  test("campo ausente do snapshot (solicitação antiga, campo novo) não gera falso conflito", () => {
    const snapshot = { price: 500000 };
    const atual = { price: 500000, bedrooms: 3 };
    expect(detectarConflitos(snapshot, atual, ["price", "bedrooms"])).toEqual([]);
  });

  test("Decimal vs number com o mesmo valor NÃO é conflito (normalização correta)", () => {
    const snapshot = { price: 500000 };
    const atual = { price: { toNumber: () => 500000 } };
    expect(detectarConflitos(snapshot, atual, ["price"])).toEqual([]);
  });

  test("múltiplos campos divergentes: todos aparecem na lista", () => {
    const snapshot = { price: 500000, condoFee: 500 };
    const atual = { price: 520000, condoFee: 600 };
    const conflitos = detectarConflitos(snapshot, atual, ["price", "condoFee"]);
    expect(conflitos.map((c) => c.campo).sort()).toEqual(["condoFee", "price"]);
  });
});
