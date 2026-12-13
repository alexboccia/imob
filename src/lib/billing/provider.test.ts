import { describe, test, expect } from "vitest";
import { proximoEstadoAssinatura, ProvedorDeCobrancaNaoConfigurado } from "./provider";

describe("proximoEstadoAssinatura — tabela pura de transições legítimas", () => {
  test("TRIALING + pagamento confirmado → ACTIVE", () => {
    expect(proximoEstadoAssinatura("TRIALING", "PAGAMENTO_CONFIRMADO")).toBe("ACTIVE");
  });

  test("TRIALING + pagamento falhou → PAST_DUE", () => {
    expect(proximoEstadoAssinatura("TRIALING", "PAGAMENTO_FALHOU")).toBe("PAST_DUE");
  });

  test("ACTIVE + pagamento falhou → PAST_DUE", () => {
    expect(proximoEstadoAssinatura("ACTIVE", "PAGAMENTO_FALHOU")).toBe("PAST_DUE");
  });

  test("PAST_DUE + pagamento confirmado → ACTIVE (recuperação)", () => {
    expect(proximoEstadoAssinatura("PAST_DUE", "PAGAMENTO_CONFIRMADO")).toBe("ACTIVE");
  });

  test("CANCELED + reativação solicitada → ACTIVE", () => {
    expect(proximoEstadoAssinatura("CANCELED", "REATIVACAO_SOLICITADA")).toBe("ACTIVE");
  });

  test("transição sem sentido devolve null, nunca lança", () => {
    expect(proximoEstadoAssinatura("CANCELED", "PAGAMENTO_CONFIRMADO")).toBeNull();
    expect(proximoEstadoAssinatura("TRIALING", "REATIVACAO_SOLICITADA")).toBeNull();
  });
});

describe("ProvedorDeCobrancaNaoConfigurado — ausência de integração é um erro alto", () => {
  test("qualquer método lança, nunca devolve sucesso simulado", async () => {
    const provedor = new ProvedorDeCobrancaNaoConfigurado();
    await expect(provedor.criarAssinatura("org", "plan", "chave")).rejects.toThrow(
      /Nenhum provedor de cobrança está configurado/
    );
    await expect(provedor.cancelarAssinatura("sub", "chave")).rejects.toThrow();
    expect(() => provedor.interpretarWebhook({})).toThrow();
  });
});
