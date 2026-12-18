import { describe, expect, test } from "vitest";
import { origemConfiavel } from "@/lib/platform/origem-confiavel";

describe("origemConfiavel (Fase 143)", () => {
  test("usa o Host bruto da requisição, com porta, preservando o protocolo", () => {
    expect(origemConfiavel("demo.syntaks.com.br", "https:", "https://fallback")).toBe(
      "https://demo.syntaks.com.br"
    );
  });

  test("preserva porta local (ex: localhost:3000)", () => {
    expect(origemConfiavel("localhost:3000", "http:", "http://fallback")).toBe("http://localhost:3000");
  });

  test("normaliza para minúsculas", () => {
    expect(origemConfiavel("DEMO.SYNTAKS.COM.BR", "https:", "https://fallback")).toBe(
      "https://demo.syntaks.com.br"
    );
  });

  test("nunca usa o hostname bruto da DigitalOcean como se fosse confiável — mas também nunca o rejeita: é só mais um Host válido como outro qualquer, a decisão de reservar fica em hostnameReservado, não aqui", () => {
    expect(origemConfiavel("imob-f4vb3.ondigitalocean.app", "https:", "https://fallback")).toBe(
      "https://imob-f4vb3.ondigitalocean.app"
    );
  });

  test("cai no fallback quando o Host está ausente", () => {
    expect(origemConfiavel(null, "https:", "https://fallback.exemplo")).toBe("https://fallback.exemplo");
  });

  test("cai no fallback quando o Host é estruturalmente inválido", () => {
    expect(origemConfiavel("https://host-com-protocolo", "https:", "https://fallback.exemplo")).toBe(
      "https://fallback.exemplo"
    );
    expect(origemConfiavel("host/com/path", "https:", "https://fallback.exemplo")).toBe(
      "https://fallback.exemplo"
    );
  });
});
