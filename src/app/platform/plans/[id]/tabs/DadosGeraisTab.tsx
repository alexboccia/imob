import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import { Card, CardHeader, CardTitle, CardContent } from "@/components/ui/card";
import { buttonVariants } from "@/components/ui/button";
import { cn } from "@/lib/utils";

type Plano = {
  id: string;
  name: string;
  code: string;
  description: string | null;
  active: boolean;
};

function Linha({ label, valor }: { label: string; valor: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between text-sm py-1">
      <span className="text-muted-foreground">{label}</span>
      <span className="font-medium">{valor}</span>
    </div>
  );
}

// Fase 152.3 — Dados gerais: só campos que JÁ existem no schema (name,
// code, description, active). O brief pede também "ordem de
// apresentação", "visibilidade na página pública" e "plano padrão" —
// nenhum desses 3 campos existe hoje em Plan. A ordem de apresentação
// é hoje uma constante no código (ORDEM_PLANOS, src/lib/platform/
// planos-ordem.ts), não um dado editável por plano; não existe conceito
// de "plano padrão" nem de visibilidade pública independente de
// `active`. Inventar 3 migrations sem um pedido de negócio concreto
// por trás contrariaria a seção 3 do brief ("não duplique... regras
// de negócio existentes") na direção oposta — fica documentado como
// pendência explícita (ver 00-RELATORIO-FINAL.md), mesmo critério já
// usado em Dados Cadastrais de Organizations (Fase 151.2).
export function DadosGeraisTab({ plano }: { plano: Plano }) {
  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-2">
        <CardTitle className="text-base">Dados gerais</CardTitle>
        <Link href={`/platform/plans/${plano.id}/editar`} className={cn(buttonVariants({ variant: "outline", size: "sm" }))}>
          Editar plano
        </Link>
      </CardHeader>
      <CardContent className="divide-y">
        <Linha label="Nome" valor={plano.name} />
        <Linha label="Identificador (code)" valor={<span className="font-mono text-xs">{plano.code}</span>} />
        <Linha label="Descrição" valor={plano.description || "—"} />
        <Linha
          label="Disponibilidade comercial"
          valor={
            plano.active ? (
              <Badge className="bg-green-600 text-white">Disponível</Badge>
            ) : (
              <Badge variant="secondary">Indisponível</Badge>
            )
          }
        />
        <Linha label="Ordem de apresentação" valor="Fixa por código (ver pendências)" />
        <Linha label="Visibilidade na página pública" valor="Não configurável por plano (ver pendências)" />
        <Linha label="Plano padrão" valor="Conceito não existe hoje (ver pendências)" />
      </CardContent>
    </Card>
  );
}
