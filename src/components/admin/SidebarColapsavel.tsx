"use client";

import { useSyncExternalStore, type ReactNode } from "react";
import { PanelLeftClose, PanelLeftOpen } from "lucide-react";

// Oculta/expande a sidebar inteira (não um modo "só ícones" — os itens
// dela, como SeletorOrganizacao e BuscaGlobal, não têm uma versão
// compacta). O conteúdo em si (children) é o que já era renderizado no
// servidor dentro do <aside> de src/app/app/layout.tsx — este componente
// só decide a largura e onde fica a alça de alternância.
//
// Preferência por localStorage, mesmo padrão já estabelecido em
// GrupoNavAdmin.tsx/favoritos-store.ts (useSyncExternalStore): o
// servidor não conhece o storage ("getServerSnapshot" devolve sempre
// expandida, evitando mismatch de hidratação), e um evento próprio
// avisa esta mesma aba quando o botão grava uma escolha nova (o evento
// nativo "storage" só dispara em OUTRAS abas).

const CHAVE_ARMAZENAMENTO = "syntaks:menu-colapsado";
const EVENTO_PREFERENCIA = "syntaks:menu-colapsado-alterado";

function lerPreferencia(): boolean {
  try {
    return window.localStorage.getItem(CHAVE_ARMAZENAMENTO) === "1";
  } catch {
    // Navegação privada, storage bloqueado etc. — sidebar continua
    // expandida (o padrão), sem preferência persistida.
    return false;
  }
}

function salvarPreferencia(colapsada: boolean): void {
  try {
    window.localStorage.setItem(CHAVE_ARMAZENAMENTO, colapsada ? "1" : "0");
  } catch {
    // Persistir é um extra, nunca um requisito para o menu funcionar.
  }
  window.dispatchEvent(new Event(EVENTO_PREFERENCIA));
}

function inscreverPreferencia(aoMudar: () => void) {
  window.addEventListener("storage", aoMudar);
  window.addEventListener(EVENTO_PREFERENCIA, aoMudar);
  return () => {
    window.removeEventListener("storage", aoMudar);
    window.removeEventListener(EVENTO_PREFERENCIA, aoMudar);
  };
}

function usePreferenciaColapsada(): boolean {
  return useSyncExternalStore(inscreverPreferencia, lerPreferencia, () => false);
}

export function SidebarColapsavel({ children }: { children: ReactNode }) {
  const colapsada = usePreferenciaColapsada();

  return (
    <>
      <aside
        className={`hidden md:flex shrink-0 border-r bg-gray-50 overflow-hidden transition-[width] duration-150 ${
          colapsada ? "w-0 border-r-0" : "w-56"
        }`}
      >
        <div className="w-56 min-w-0 flex flex-col h-full">{children}</div>
      </aside>
      <button
        type="button"
        onClick={() => salvarPreferencia(!colapsada)}
        aria-label={colapsada ? "Expandir menu" : "Ocultar menu"}
        title={colapsada ? "Expandir menu" : "Ocultar menu"}
        className={`hidden md:flex items-center justify-center w-5 h-10 fixed top-1/2 -translate-y-1/2 z-20 rounded-r-md border border-l-0 bg-gray-50 text-gray-500 transition-[left] duration-150 hover:bg-gray-100 hover:text-gray-900 ${
          colapsada ? "left-0" : "left-56"
        }`}
      >
        {colapsada ? <PanelLeftOpen className="w-3.5 h-3.5" /> : <PanelLeftClose className="w-3.5 h-3.5" />}
      </button>
    </>
  );
}
