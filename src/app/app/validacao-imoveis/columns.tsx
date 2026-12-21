"use client";

import Link from "next/link";
import { Badge } from "@/components/ui/badge";
import type { DataTableColumn } from "@/components/admin/data-table/DataTable";
import { STATUS_VALIDACAO_LABEL } from "@/lib/validacao-imovel/rotulos";
import { formatarCodigoImovel } from "@/lib/format";

export type ValidacaoImovelRow = {
  id: string;
  propertyId: string;
  codigoImovel: number;
  imovelTitulo: string;
  proprietarioNome: string;
  responsavelNome: string | null;
  createdAt: string;
  updatedAt: string;
  status: string;
};

const TOM_POR_STATUS: Record<string, "secondary" | "outline" | "default"> = {
  AGUARDANDO_ANALISE: "default",
  CONFIRMADO: "secondary",
  ATUALIZADO: "secondary",
  REJEITADO: "outline",
  EXPIRADO: "outline",
  CANCELADO: "outline",
  FALHA_ENVIO: "outline",
  AGUARDANDO_PROPRIETARIO: "outline",
  AGUARDANDO_ENVIO: "outline",
};

export const validacaoImoveisColumns: DataTableColumn<ValidacaoImovelRow>[] = [
  {
    accessorKey: "codigoImovel",
    header: "Código",
    cell: ({ row }) => (
      <Link
        href={`/app/imoveis/${row.original.propertyId}`}
        className="text-primary underline-offset-4 hover:underline"
      >
        {formatarCodigoImovel(row.original.codigoImovel)}
      </Link>
    ),
  },
  {
    accessorKey: "imovelTitulo",
    header: "Imóvel",
    cell: ({ row }) => <span className="min-w-0 break-words">{row.original.imovelTitulo}</span>,
  },
  { accessorKey: "proprietarioNome", header: "Proprietário" },
  {
    accessorKey: "responsavelNome",
    header: "Corretor responsável",
    cell: ({ row }) =>
      row.original.responsavelNome ?? <span className="text-muted-foreground">—</span>,
  },
  {
    // Já formatado em page.tsx (formatarDataNoFuso, com o fuso explícito
    // da organização) — nunca formatar aqui dentro do cell renderer, ver
    // o comentário lá: formatar sem timeZone explícito quebra hidratação
    // (servidor e navegador podem ter fuso padrão diferente).
    accessorKey: "createdAt",
    header: "Solicitado em",
  },
  {
    accessorKey: "updatedAt",
    header: "Última atualização",
  },
  {
    accessorKey: "status",
    header: "Status",
    cell: ({ row }) => (
      <Badge variant={TOM_POR_STATUS[row.original.status] ?? "outline"}>
        {STATUS_VALIDACAO_LABEL[row.original.status] ?? row.original.status}
      </Badge>
    ),
  },
  {
    accessorKey: "id",
    header: "Ações",
    cell: ({ row }) => (
      <Link
        href={`/app/validacao-imoveis/${row.original.id}`}
        className="text-sm font-medium text-primary underline-offset-4 hover:underline"
      >
        Revisar
      </Link>
    ),
  },
];
