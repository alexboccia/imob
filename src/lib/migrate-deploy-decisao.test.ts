import { describe, test, expect } from "vitest";
import {
  decidirAcaoMigrateDeploy,
  MODO_APLICAR,
  MODO_PULAR_INTENCIONAL,
} from "@/lib/migrate-deploy-decisao";

describe("decidirAcaoMigrateDeploy", () => {
  test('modo "apply" aplica migrations', () => {
    expect(decidirAcaoMigrateDeploy(MODO_APLICAR)).toEqual({ tipo: "aplicar" });
  });

  test('modo "skip-intentional" pula migrations, sem erro', () => {
    const acao = decidirAcaoMigrateDeploy(MODO_PULAR_INTENCIONAL);
    expect(acao.tipo).toBe("pular");
  });

  test("ausente (undefined) é erro, nunca aplica nem pula silenciosamente", () => {
    expect(decidirAcaoMigrateDeploy(undefined).tipo).toBe("erro");
  });

  test("string vazia é erro", () => {
    expect(decidirAcaoMigrateDeploy("").tipo).toBe("erro");
  });

  test("qualquer valor fora dos dois literais exatos é erro (sem fuzzy match)", () => {
    expect(decidirAcaoMigrateDeploy("Apply").tipo).toBe("erro");
    expect(decidirAcaoMigrateDeploy("true").tipo).toBe("erro");
    expect(decidirAcaoMigrateDeploy("skip").tipo).toBe("erro");
    expect(decidirAcaoMigrateDeploy("skip-intentional ").tipo).toBe("erro");
  });

  test("mensagem de erro cita os dois valores válidos", () => {
    const acao = decidirAcaoMigrateDeploy("qualquer-coisa");
    if (acao.tipo !== "erro") throw new Error("esperava erro");
    expect(acao.motivo).toContain(MODO_APLICAR);
    expect(acao.motivo).toContain(MODO_PULAR_INTENCIONAL);
  });
});
