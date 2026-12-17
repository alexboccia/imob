"use client";

import { abrirPreferenciasCookies } from "@/lib/cookie-consent-store";

// Abre o modal de preferências diretamente (nunca é só um link pra uma
// página estática, pedido explícito) — mesma cor/hover dos outros links
// da coluna "Legal" do rodapé, só que um <button>, não um <Link>.
export function PreferenciasCookiesTrigger() {
  return (
    <button
      type="button"
      onClick={abrirPreferenciasCookies}
      className="block text-left text-slate-600 hover:text-[var(--syntaks-blue)]"
    >
      Preferências de cookies
    </button>
  );
}
