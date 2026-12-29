"use client";

import { useSyncExternalStore } from "react";
import { List, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

// Fase 151.1 — "Preserve a preferência do operador entre acessos,
// utilizando o mecanismo existente ou uma solução simples e segura."
// Mesmo padrão já estabelecido em SidebarColapsavel.tsx/GrupoNavAdmin.tsx
// (useSyncExternalStore + localStorage): servidor sempre devolve
// "tabela" (getServerSnapshot), evitando mismatch de hidratação, e um
// evento próprio avisa esta mesma aba quando o botão grava uma escolha
// (o evento nativo "storage" só dispara em OUTRAS abas).
const CHAVE_ARMAZENAMENTO = "syntaks:platform-organizations-visualizacao";
const EVENTO_PREFERENCIA = "syntaks:platform-organizations-visualizacao-alterada";

type Visualizacao = "tabela" | "cards";

function lerPreferencia(): Visualizacao {
  try {
    const salvo = window.localStorage.getItem(CHAVE_ARMAZENAMENTO);
    return salvo === "cards" ? "cards" : "tabela";
  } catch {
    return "tabela";
  }
}

function salvarPreferencia(v: Visualizacao): void {
  try {
    window.localStorage.setItem(CHAVE_ARMAZENAMENTO, v);
  } catch {
    // Persistir é um extra, nunca um requisito pra alternância funcionar.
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

function usePreferenciaVisualizacao(): Visualizacao {
  return useSyncExternalStore(inscreverPreferencia, lerPreferencia, () => "tabela");
}

export function VisualizacaoToggle({
  tabela,
  cards,
}: {
  tabela: React.ReactNode;
  cards: React.ReactNode;
}) {
  const visualizacao = usePreferenciaVisualizacao();

  return (
    <div>
      <div className="mb-3 flex justify-end gap-1">
        <button
          type="button"
          onClick={() => salvarPreferencia("tabela")}
          aria-pressed={visualizacao === "tabela"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm",
            visualizacao === "tabela" ? "bg-muted font-medium" : "text-muted-foreground"
          )}
        >
          <List className="h-4 w-4" />
          Tabela
        </button>
        <button
          type="button"
          onClick={() => salvarPreferencia("cards")}
          aria-pressed={visualizacao === "cards"}
          className={cn(
            "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-sm",
            visualizacao === "cards" ? "bg-muted font-medium" : "text-muted-foreground"
          )}
        >
          <LayoutGrid className="h-4 w-4" />
          Cards
        </button>
      </div>
      <div className={visualizacao === "tabela" ? "" : "hidden"}>{tabela}</div>
      <div className={visualizacao === "cards" ? "" : "hidden"}>{cards}</div>
    </div>
  );
}
