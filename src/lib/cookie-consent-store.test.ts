import { describe, test, expect, beforeEach, afterEach, vi } from "vitest";
import {
  EVENTO_CONSENTIMENTO,
  EVENTO_ABRIR_PREFERENCIAS,
  _limparMemoriaConsentimento,
  aceitarTodos,
  recusarOpcionais,
  salvarPreferencias,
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

  // "Revogar" (seção 9 da Política de Cookies) é feito reabrindo as
  // preferências e recusando/desmarcando o analítico — recusarOpcionais
  // é o mecanismo. Grava um registro NOVO e válido (não apaga): o banner
  // não deve reaparecer depois, porque existe sim uma decisão válida.
  test("revogar via recusarOpcionais: registro continua válido (não-null), banner não reaparece", () => {
    const { storage } = localStorageFalso();
    montarJanela(storage);
    aceitarTodos();
    expect(lerConsentimento(storage)?.categorias.analiticos).toBe(true);

    recusarOpcionais();
    const registro = lerConsentimento(storage);
    expect(registro).not.toBeNull();
    expect(registro?.categorias.analiticos).toBe(false);
    expect(registro?.categorias.necessarios).toBe(true);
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
