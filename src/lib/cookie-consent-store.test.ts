import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import {
  EVENTO_CONSENTIMENTO,
  EVENTO_ABRIR_PREFERENCIAS,
  _limparMemoriaConsentimento,
  aceitarTodos,
  recusarOpcionais,
  salvarPreferencias,
  revogar,
  abrirPreferenciasCookies,
  inscreverConsentimento,
} from "@/lib/cookie-consent-store";
import { lerConsentimento, type ArmazenamentoSimples } from "@/lib/cookie-consent";

// =======================================================================
// Store de consentimento — mesmo racional de teste de favoritos-store.
// Roda em Node com um window mínimo (EventTarget + localStorage falso).
// =======================================================================

function localStorageFalso(inicial: Record<string, string> = {}) {
  const dados = new Map(Object.entries(inicial));
  const storage: ArmazenamentoSimples = {
    getItem: (k) => dados.get(k) ?? null,
    setItem: (k, v) => void dados.set(k, v),
    removeItem: (k) => void dados.delete(k),
  };
  return { dados, storage };
}

function montarJanela(storage: unknown) {
  const janela = new EventTarget() as EventTarget & { localStorage?: unknown };
  Object.defineProperty(janela, "localStorage", {
    get() {
      return storage;
    },
  });
  vi.stubGlobal("window", janela);
  return janela;
}

beforeEach(() => _limparMemoriaConsentimento());
afterEach(() => vi.unstubAllGlobals());

describe("ações do store", () => {
  test("aceitarTodos grava analiticos:true", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    aceitarTodos();
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(true);
  });

  test("recusarOpcionais grava analiticos:false", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    recusarOpcionais();
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(false);
  });

  test("salvarPreferencias grava exatamente o valor passado", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    salvarPreferencias(true);
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(true);
    salvarPreferencias(false);
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(false);
  });

  test("revogar remove o registro — volta a ser null", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    aceitarTodos();
    expect(lerConsentimento(storage)).not.toBeNull();
    revogar();
    expect(lerConsentimento(storage)).toBeNull();
  });
});

describe("sincronização", () => {
  test("toda ação avisa quem está inscrito via EVENTO_CONSENTIMENTO", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    const aoMudar = vi.fn();
    const cancelar = inscreverConsentimento(aoMudar);

    aceitarTodos();
    recusarOpcionais();
    expect(aoMudar).toHaveBeenCalledTimes(2);

    cancelar();
    salvarPreferencias(true);
    expect(aoMudar).toHaveBeenCalledTimes(2);
  });

  test("outra aba: evento storage do navegador também avisa", () => {
    const { storage } = localStorageFalso();
    const janela = montarJanela(storage);
    const aoMudar = vi.fn();
    inscreverConsentimento(aoMudar);

    janela.dispatchEvent(new Event("storage"));
    expect(aoMudar).toHaveBeenCalledTimes(1);
    expect(EVENTO_CONSENTIMENTO).not.toBe("storage");
  });

  test("abrirPreferenciasCookies dispara EVENTO_ABRIR_PREFERENCIAS — é o que o rodapé usa pra abrir o modal", () => {
    const { storage } = localStorageFalso();
    const janela = montarJanela(storage);
    const aoAbrir = vi.fn();
    janela.addEventListener(EVENTO_ABRIR_PREFERENCIAS, aoAbrir);

    abrirPreferenciasCookies();
    expect(aoAbrir).toHaveBeenCalledTimes(1);
  });
});
