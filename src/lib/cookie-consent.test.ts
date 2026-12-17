import { describe, test, expect, vi, afterEach } from "vitest";
import {
  VERSAO_POLITICA_COOKIES,
  VERSAO_MECANISMO_CONSENTIMENTO,
  VALIDADE_CONSENTIMENTO_DIAS,
  armazenamentoDoNavegador,
  lerConsentimento,
  gravarConsentimento,
  revogarConsentimento,
  type ArmazenamentoSimples,
} from "@/lib/cookie-consent";

// =======================================================================
// Consentimento de cookies — fail-CLOSED em todo ramo (diferente de
// favoritos.ts, que é fail-open). Cada teste de "ausência/erro/versão
// diferente/expirado" confirma que o resultado é SEMPRE "sem
// consentimento", nunca "autorizado por engano".
// =======================================================================

function storageFalso(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  const storage: ArmazenamentoSimples = {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
    removeItem: (k) => void dados.delete(k),
  };
  return { storage, dados };
}

afterEach(() => vi.useRealTimers());

describe("lerConsentimento — fail-closed", () => {
  test("nenhum registro: null", () => {
    const { storage } = storageFalso();
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("armazenamento null (bloqueado): null", () => {
    expect(lerConsentimento(null)).toBeNull();
  });

  test("registro corrompido (JSON inválido): null", () => {
    const { storage } = storageFalso({ "syntaks:cookie-consentimento:v1": "{não é json" });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("registro com formato inesperado (faltando campo): null", () => {
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({ categorias: { necessarios: true } }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("categorias.necessarios !== true: null (nunca aceita necessarios:false)", () => {
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: false, analiticos: true },
        decididoEm: new Date().toISOString(),
        versaoPolitica: VERSAO_POLITICA_COOKIES,
        versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
      }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("versão da política diferente da atual: null (exige nova manifestação)", () => {
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: true, analiticos: true },
        decididoEm: new Date().toISOString(),
        versaoPolitica: "0.9",
        versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
      }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("versão do mecanismo diferente da atual: null", () => {
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: true, analiticos: true },
        decididoEm: new Date().toISOString(),
        versaoPolitica: VERSAO_POLITICA_COOKIES,
        versaoMecanismo: "0.9",
      }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("consentimento expirado (mais de 12 meses): null", () => {
    const antigo = new Date();
    antigo.setDate(antigo.getDate() - (VALIDADE_CONSENTIMENTO_DIAS + 1));
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: true, analiticos: true },
        decididoEm: antigo.toISOString(),
        versaoPolitica: VERSAO_POLITICA_COOKIES,
        versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
      }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("consentimento dentro da validade: registro retornado de verdade", () => {
    const recente = new Date();
    recente.setDate(recente.getDate() - 1);
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: true, analiticos: true },
        decididoEm: recente.toISOString(),
        versaoPolitica: VERSAO_POLITICA_COOKIES,
        versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
      }),
    });
    const registro = lerConsentimento(storage);
    expect(registro).not.toBeNull();
    expect(registro?.categorias.analiticos).toBe(true);
  });

  test("data inválida em decididoEm: null", () => {
    const { storage } = storageFalso({
      "syntaks:cookie-consentimento:v1": JSON.stringify({
        categorias: { necessarios: true, analiticos: true },
        decididoEm: "não-e-uma-data",
        versaoPolitica: VERSAO_POLITICA_COOKIES,
        versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
      }),
    });
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("getItem lança (SecurityError): null, nunca propaga o erro", () => {
    const storage: ArmazenamentoSimples = {
      getItem: () => {
        throw new Error("SecurityError");
      },
      setItem: vi.fn(),
      removeItem: vi.fn(),
    };
    expect(lerConsentimento(storage)).toBeNull();
  });
});

describe("gravarConsentimento", () => {
  test("grava categorias, timestamp e versões atuais; leitura devolve o mesmo valor", () => {
    const { storage } = storageFalso();
    expect(gravarConsentimento(storage, true)).toBe(true);
    const registro = lerConsentimento(storage);
    expect(registro).toEqual({
      categorias: { necessarios: true, analiticos: true },
      decididoEm: expect.any(String),
      versaoPolitica: VERSAO_POLITICA_COOKIES,
      versaoMecanismo: VERSAO_MECANISMO_CONSENTIMENTO,
    });
  });

  test("recusar opcionais grava analiticos:false", () => {
    const { storage } = storageFalso();
    gravarConsentimento(storage, false);
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(false);
  });

  test("armazenamento null: false, nunca lança", () => {
    expect(gravarConsentimento(null, true)).toBe(false);
  });

  test("setItem lança (cota/bloqueio): false — falha de persistência nunca autoriza nada", () => {
    const storage: ArmazenamentoSimples = {
      getItem: () => null,
      setItem: () => {
        throw new Error("QuotaExceededError");
      },
      removeItem: vi.fn(),
    };
    expect(gravarConsentimento(storage, true)).toBe(false);
  });

  test("gravar de novo substitui a decisão anterior (nunca acumula/mescla)", () => {
    const { storage } = storageFalso();
    gravarConsentimento(storage, true);
    gravarConsentimento(storage, false);
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(false);
  });
});

describe("revogarConsentimento", () => {
  test("remove o registro — próxima leitura é null, banner reaparece", () => {
    const { storage } = storageFalso();
    gravarConsentimento(storage, true);
    expect(lerConsentimento(storage)).not.toBeNull();
    expect(revogarConsentimento(storage)).toBe(true);
    expect(lerConsentimento(storage)).toBeNull();
  });

  test("armazenamento null: false", () => {
    expect(revogarConsentimento(null)).toBe(false);
  });
});

describe("armazenamentoDoNavegador", () => {
  test("sem window (SSR): null", () => {
    expect(armazenamentoDoNavegador()).toBeNull();
  });
});
