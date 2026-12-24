"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { rotuloSelecionado } from "@/lib/select-rotulo";

const OPCOES = [
  { valor: "10", label: "10 por página" },
  { valor: "20", label: "20 por página" },
  { valor: "30", label: "30 por página" },
  { valor: "50", label: "50 por página" },
];

const ROTULOS: Record<string, string> = Object.fromEntries(
  OPCOES.map((o) => [o.valor, o.label])
);

export function SeletorQuantidadePorPagina({ valorAtual }: { valorAtual: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  function aoMudar(valor: string | null) {
    const params = new URLSearchParams(searchParams.toString());
    if (!valor || valor === OPCOES[0].valor) {
      params.delete("pageSize");
    } else {
      params.set("pageSize", valor);
    }
    // Muda a quantidade por página sempre volta pra página 1 — a página
    // atual deixa de fazer sentido quando o tamanho da página muda (ex:
    // estar na página 3 de 20 em 20 não corresponde a nada ao trocar
    // para 50 em 50).
    params.delete("page");
    router.push(`${pathname}?${params.toString()}`);
  }

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="text-muted-foreground whitespace-nowrap">
        Exibir:
      </span>
      <Select value={valorAtual} onValueChange={aoMudar}>
        <SelectTrigger>
          <SelectValue>
            {(valor) => rotuloSelecionado(valor, ROTULOS, OPCOES[0].label)}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {OPCOES.map((opcao) => (
            <SelectItem key={opcao.valor} value={opcao.valor}>
              {opcao.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </label>
  );
}
