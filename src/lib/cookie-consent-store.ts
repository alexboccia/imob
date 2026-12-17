import { useSyncExternalStore } from "react";
import {
  armazenamentoDoNavegador,
  gravarConsentimento,
  lerConsentimento,
  type RegistroConsentimento,
} from "@/lib/cookie-consent";

// =======================================================================
// Store de consentimento de cookies — mesmo padrão de favoritos-store.ts:
// localStorage é o estado, useSyncExternalStore faz cada componente reler
// quando ele muda (nesta aba, pelo evento próprio; em outra aba, pelo
// evento "storage" do navegador). O banner, o modal de preferências e o
// link do rodapé nunca duplicam estado entre si — todos leem daqui.
// =======================================================================

export const EVENTO_CONSENTIMENTO = "syntaks:cookie-consentimento-alterado";
// Disparado pelo link "Preferências de cookies" do rodapé — o modal (que
// vive escopado a institucional/layout.tsx, fora da árvore do Footer)
// escuta este evento pra se abrir, em vez de exigir Context/prop drilling
// entre duas partes não aparentadas da árvore.
export const EVENTO_ABRIR_PREFERENCIAS = "syntaks:abrir-preferencias-cookies";

let ultimaLeitura: { assinatura: string; valor: RegistroConsentimento | null } | null = null;

// useSyncExternalStore exige a MESMA referência enquanto o valor não
// muda — ler o storage de novo sempre devolve um objeto novo.
function consentimentoAtual(): RegistroConsentimento | null {
  const valor = lerConsentimento(armazenamentoDoNavegador());
  const assinatura = JSON.stringify(valor);
  if (ultimaLeitura && ultimaLeitura.assinatura === assinatura) return ultimaLeitura.valor;
  ultimaLeitura = { assinatura, valor };
  return valor;
}

export function inscreverConsentimento(aoMudar: () => void) {
  window.addEventListener("storage", aoMudar);
  window.addEventListener(EVENTO_CONSENTIMENTO, aoMudar);
  return () => {
    window.removeEventListener("storage", aoMudar);
    window.removeEventListener(EVENTO_CONSENTIMENTO, aoMudar);
  };
}

function avisar() {
  window.dispatchEvent(new Event(EVENTO_CONSENTIMENTO));
}

export function aceitarTodos() {
  gravarConsentimento(armazenamentoDoNavegador(), true);
  avisar();
}

// Também é o mecanismo de "revogação" descrito na Política de Cookies
// (seção 9): reabrir as preferências e recusar/desmarcar o analítico
// grava um registro NOVO e válido com analiticos:false — nunca apaga o
// registro por completo. É de propósito: o banner só volta a aparecer
// quando NÃO existe registro válido (ver useConsentimento), e reexibi-lo
// logo depois de alguém acabar de decidir "não quero" seria a prática
// ruim que este desenho evita. Uma função que apagava o registro por
// completo (`revogar()`, chamada só pelo próprio teste, nunca por
// nenhum componente) foi removida por decisão explícita — reintroduzir
// esse comportamento exigiria aprovação própria, não é o que a seção 9
// da política descreve.
export function recusarOpcionais() {
  gravarConsentimento(armazenamentoDoNavegador(), false);
  avisar();
}

export function salvarPreferencias(analiticos: boolean) {
  gravarConsentimento(armazenamentoDoNavegador(), analiticos);
  avisar();
}

export function abrirPreferenciasCookies() {
  window.dispatchEvent(new Event(EVENTO_ABRIR_PREFERENCIAS));
}

/**
 * `undefined` até o navegador ser consultado (o servidor não conhece o
 * storage — "ainda não sei" nunca pode ser confundido com "sem
 * consentimento", senão o banner piscaria indevidamente durante a
 * hidratação); depois, o registro válido ou `null` (sem consentimento
 * válido agora — banner deve aparecer).
 */
export function useConsentimento(): RegistroConsentimento | null | undefined {
  return useSyncExternalStore(inscreverConsentimento, consentimentoAtual, () => undefined);
}

/** Só para testes. */
export function _limparMemoriaConsentimento() {
  ultimaLeitura = null;
}
