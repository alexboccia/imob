import { describe, test, expect } from "vitest";
import { mesValido, intervaloDoMes, mesAnterior, proximoMes, formatarDataCalendario } from "./mes-cobranca";

describe("mes-cobranca", () => {
  test("mesValido aceita apenas YYYY-MM com mês entre 01 e 12", () => {
    expect(mesValido("2026-01")).toBe(true);
    expect(mesValido("2026-12")).toBe(true);
    expect(mesValido("2026-13")).toBe(false);
    expect(mesValido("2026-00")).toBe(false);
    expect(mesValido("26-01")).toBe(false);
    expect(mesValido("2026-1")).toBe(false);
  });

  test("intervaloDoMes devolve o primeiro dia do mês e o primeiro dia do mês seguinte, em UTC", () => {
    const { inicio, fim } = intervaloDoMes("2026-02");
    expect(inicio.toISOString()).toBe("2026-02-01T00:00:00.000Z");
    expect(fim.toISOString()).toBe("2026-03-01T00:00:00.000Z");
  });

  test("intervaloDoMes atravessa o ano corretamente (dezembro -> janeiro)", () => {
    const { fim } = intervaloDoMes("2026-12");
    expect(fim.toISOString()).toBe("2027-01-01T00:00:00.000Z");
  });

  test("mesAnterior e proximoMes são inversos um do outro", () => {
    expect(mesAnterior("2026-03")).toBe("2026-02");
    expect(mesAnterior("2026-01")).toBe("2025-12");
    expect(proximoMes("2026-02")).toBe("2026-03");
    expect(proximoMes("2026-12")).toBe("2027-01");
  });

  // Fase 150.1 — regressão do bug real relatado: a próxima cobrança da
  // hboccia imóveis aparecia como 24/01/2027 na tela antiga e 23/01/2027
  // na Central Financeira. Causa raiz: currentPeriodEnd nasce de
  // <input type="date"> ("2027-01-24"), que vira meia-noite UTC daquele
  // dia — formatar isso com um fuso diferente de UTC (America/Sao_Paulo,
  // UTC-3) subtrai 3 horas e cai no dia anterior.
  test("formatarDataCalendario nunca perde um dia por causa do fuso (regressão da divergência 24/01 -> 23/01)", () => {
    const meiaNoiteUtc = new Date("2027-01-24T00:00:00.000Z");
    expect(formatarDataCalendario(meiaNoiteUtc)).toBe("24/01/2027");
    expect(formatarDataCalendario("2027-01-24")).toBe("24/01/2027");
    expect(formatarDataCalendario("2027-01-24T00:00:00.000Z")).toBe("24/01/2027");
  });

  test("formatarDataCalendario devolve travessão para valor nulo", () => {
    expect(formatarDataCalendario(null)).toBe("—");
  });
});
