import Link from "next/link";
import { cn } from "@/lib/utils";

// Fase 151.2 — mesmo padrão de abas já aprovado na Central Financeira
// (Fase 150), src/app/platform/cobranca/TabsNav.tsx: server component,
// Link simples preservando a query string, sem estado de cliente.
export const ABAS = [
  "visao-geral",
  "dados-cadastrais",
  "financeiro",
  "utilizacao",
  "modulos",
  "usuarios",
  "dominios",
  "integracoes",
  "auditoria",
] as const;

export type Aba = (typeof ABAS)[number];

const RÓTULOS: Record<Aba, string> = {
  "visao-geral": "Visão geral",
  "dados-cadastrais": "Dados cadastrais",
  financeiro: "Financeiro",
  utilizacao: "Utilização",
  modulos: "Módulos",
  usuarios: "Usuários",
  dominios: "Domínios",
  integracoes: "Integrações",
  auditoria: "Auditoria",
};

export function abaValida(valor: string | undefined): Aba {
  return (ABAS as readonly string[]).includes(valor ?? "") ? (valor as Aba) : "visao-geral";
}

export function TabsNav({ organizationId, abaAtual }: { organizationId: string; abaAtual: Aba }) {
  return (
    <div className="flex flex-wrap gap-1 border-b pb-px">
      {ABAS.map((aba) => (
        <Link
          key={aba}
          href={`/platform/organizations/${organizationId}?tab=${aba}`}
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
