import Link from "next/link";
import { cn } from "@/lib/utils";

const ABAS = [
  { valor: "visao-geral", rotulo: "Visão geral" },
  { valor: "assinaturas", rotulo: "Assinaturas" },
  { valor: "faturas", rotulo: "Faturas" },
  { valor: "inadimplencia", rotulo: "Inadimplência" },
  { valor: "relatorios", rotulo: "Relatórios" },
] as const;

export type AbaCobranca = (typeof ABAS)[number]["valor"];

export function abaValida(valor: string | undefined): AbaCobranca {
  return (ABAS.find((a) => a.valor === valor)?.valor ?? "visao-geral") as AbaCobranca;
}

export function TabsNav({ abaAtual, mes }: { abaAtual: AbaCobranca; mes: string }) {
  return (
    <nav className="flex flex-wrap gap-1 border-b" aria-label="Abas da Central Financeira">
      {ABAS.map((aba) => (
        <Link
          key={aba.valor}
          href={`/platform/cobranca?tab=${aba.valor}&mes=${mes}`}
          aria-current={aba.valor === abaAtual ? "page" : undefined}
          className={cn(
            "px-3 py-2 text-sm font-medium border-b-2 -mb-px",
            aba.valor === abaAtual
              ? "border-primary text-primary"
              : "border-transparent text-muted-foreground hover:text-foreground"
          )}
        >
          {aba.rotulo}
        </Link>
      ))}
    </nav>
  );
}
