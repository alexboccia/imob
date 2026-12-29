import { describe, test, expect } from "vitest";
import { calcularPercentualUtilizacao, corUtilizacao, corUtilizacaoLimiteMaisCritico } from "./utilizacao-plano";

describe("calcularPercentualUtilizacao", () => {
  test("limite null (ilimitado) sempre devolve null, nunca 0%", () => {
    expect(calcularPercentualUtilizacao(500, null)).toBeNull();
    expect(calcularPercentualUtilizacao(0, null)).toBeNull();
  });

  test("calcula percentual arredondado normalmente", () => {
    expect(calcularPercentualUtilizacao(7, 10)).toBe(70);
    expect(calcularPercentualUtilizacao(1, 3)).toBe(33);
  });

  test("total pode ultrapassar o limite (exceção autorizada por override) e o percentual passa de 100", () => {
    expect(calcularPercentualUtilizacao(12, 10)).toBe(120);
  });

  test("limite 0 (override explícito de bloqueio total) não gera divisão por zero", () => {
    expect(calcularPercentualUtilizacao(0, 0)).toBe(0);
    expect(calcularPercentualUtilizacao(1, 0)).toBe(100);
  });
});

describe("corUtilizacao", () => {
  test("faixas do brief: verde <70, amarelo 70-<90, laranja 90-<100, vermelho >=100", () => {
    expect(corUtilizacao(0)).toBe("verde");
    expect(corUtilizacao(69)).toBe("verde");
    expect(corUtilizacao(70)).toBe("amarelo");
    expect(corUtilizacao(89)).toBe("amarelo");
    expect(corUtilizacao(90)).toBe("laranja");
    expect(corUtilizacao(99)).toBe("laranja");
    expect(corUtilizacao(100)).toBe("vermelho");
    expect(corUtilizacao(150)).toBe("vermelho");
  });
});

describe("corUtilizacaoLimiteMaisCritico (badge da listagem de organizações)", () => {
  test("nenhum par chega a 70% — não sinaliza (null)", () => {
    expect(
      corUtilizacaoLimiteMaisCritico([
        { total: 1, limite: 10 },
        { total: 2, limite: 10 },
      ])
    ).toBeNull();
  });

  test("usa o PIOR percentual entre os pares informados", () => {
    expect(
      corUtilizacaoLimiteMaisCritico([
        { total: 1, limite: 10 }, // 10%
        { total: 19, limite: 20 }, // 95%
      ])
    ).toBe("laranja");
  });

  test("tudo ilimitado (limite null) nunca sinaliza", () => {
    expect(
      corUtilizacaoLimiteMaisCritico([
        { total: 999, limite: null },
        { total: 999, limite: null },
      ])
    ).toBeNull();
  });
});
