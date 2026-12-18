import { describe, test, expect } from "vitest";
import { pushConsentDefault, atualizarConsentMode } from "@/lib/analytics-consent-mode";

function janelaFalsa() {
  return {} as { dataLayer?: unknown[] };
}

describe("pushConsentDefault", () => {
  test("empilha consent default com tudo negado", () => {
    const janela = janelaFalsa();
    pushConsentDefault(janela);
    expect(janela.dataLayer).toEqual([
      [
        "consent",
        "default",
        {
          ad_storage: "denied",
          ad_user_data: "denied",
          ad_personalization: "denied",
          analytics_storage: "denied",
        },
      ],
    ]);
  });

  test("cria dataLayer se ainda não existir, sem apagar o que já havia", () => {
    const janela = janelaFalsa();
    janela.dataLayer = ["evento-anterior"];
    pushConsentDefault(janela);
    expect(janela.dataLayer[0]).toBe("evento-anterior");
    expect(janela.dataLayer).toHaveLength(2);
  });
});

describe("atualizarConsentMode", () => {
  test("analiticos:true empilha analytics_storage granted", () => {
    const janela = janelaFalsa();
    atualizarConsentMode(true, janela);
    expect(janela.dataLayer).toEqual([["consent", "update", { analytics_storage: "granted" }]]);
  });

  test("analiticos:false empilha analytics_storage denied", () => {
    const janela = janelaFalsa();
    atualizarConsentMode(false, janela);
    expect(janela.dataLayer).toEqual([["consent", "update", { analytics_storage: "denied" }]]);
  });
});
