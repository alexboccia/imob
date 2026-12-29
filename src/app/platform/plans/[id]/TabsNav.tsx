import Link from "next/link";
import { cn } from "@/lib/utils";

// Fase 152.3 — mesmo padrão de abas já usado em
// organizations/[id]/TabsNav.tsx (Fase 151.2): server component, Link
// simples preservando a query string.
export const ABAS = [
  "visao-geral",
  "dados-gerais",
  "precos",
  "limites",
  "funcionalidades",
  "organizacoes",
  "desempenho",
  "auditoria",
] as const;

export type Aba = (typeof ABAS)[number];

const RÓTULOS: Record<Aba, string> = {
  "visao-geral": "Visão geral",
  "dados-gerais": "Dados gerais",
  precos: "Preços e condições",
  limites: "Limites",
  funcionalidades: "Funcionalidades",
  organizacoes: "Organizações",
  desempenho: "Desempenho",
  auditoria: "Auditoria",
};

export function abaValida(valor: string | undefined): Aba {
  return (ABAS as readonly string[]).includes(valor ?? "") ? (valor as Aba) : "visao-geral";
}

export function TabsNav({ planId, abaAtual }: { planId: string; abaAtual: Aba }) {
  return (
    <div className="flex flex-wrap gap-1 border-b pb-px">
      {ABAS.map((aba) => (
        <Link
          key={aba}
          href={`/platform/plans/${planId}?tab=${aba}`}
          className={cn(
            "rounded-t-md border border-b-0 px-3 py-1.5 text-sm",
            aba === abaAtual
              ? "border-border bg-background font-medium"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {RÓTULOS[aba]}
        </Link>
      ))}
    </div>
  );
}
