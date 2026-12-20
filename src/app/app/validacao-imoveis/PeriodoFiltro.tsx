"use client";

import { useRouter, usePathname, useSearchParams } from "next/navigation";
import { Input } from "@/components/ui/input";

// Mesmo componente de tests/app/auditoria/PeriodoFiltro.tsx, copiado
// (não importado entre pastas de rota) — é só um par de <input
// type="date"> escrevendo "de"/"ate" na URL, sem nada específico de
// auditoria nele.
export function PeriodoFiltro() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function navegarCom(chave: "de" | "ate", valor: string) {
    const novo = new URLSearchParams(searchParams.toString());
    if (valor) novo.set(chave, valor);
    else novo.delete(chave);
    novo.delete("page");
    router.push(`${pathname}?${novo.toString()}`);
  }

  return (
    <div className="flex items-center gap-2">
      <label htmlFor="validacao-periodo-de" className="text-sm text-muted-foreground">
        De
      </label>
      <Input
        id="validacao-periodo-de"
        type="date"
        className="w-[150px]"
        defaultValue={searchParams.get("de") ?? ""}
        onChange={(e) => navegarCom("de", e.target.value)}
      />
      <label htmlFor="validacao-periodo-ate" className="text-sm text-muted-foreground">
        até
      </label>
      <Input
        id="validacao-periodo-ate"
        type="date"
        className="w-[150px]"
        defaultValue={searchParams.get("ate") ?? ""}
        onChange={(e) => navegarCom("ate", e.target.value)}
      />
    </div>
  );
}
