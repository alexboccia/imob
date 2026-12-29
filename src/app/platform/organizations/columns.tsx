"use client";

import Link from "next/link";
import { ExternalLink, AlertTriangle } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import type { DataTableColumn } from "@/components/admin/data-table/DataTable";

export type OrganizationRow = {
  id: string;
  name: string;
  slug: string;
  planName: string;
  active: boolean;
  isDemo: boolean;
  subscriptionStatusLabel: string | null;
  membersCount: number;
  propertiesCount: number;
  temDominioPendente: boolean;
  corUtilizacaoLimite: "verde" | "amarelo" | "laranja" | "vermelho" | null;
  createdAt: string;
  siteUrl: string;
};

export const RÓTULO_COR_LIMITE: Record<NonNullable<OrganizationRow["corUtilizacaoLimite"]>, string> = {
  verde: "Perto do limite",
  amarelo: "Perto do limite",
  laranja: "Quase no limite",
  vermelho: "No limite ou acima",
};

export const VARIANTE_COR_LIMITE: Record<NonNullable<OrganizationRow["corUtilizacaoLimite"]>, string> = {
  verde: "bg-green-600 text-white",
  amarelo: "bg-amber-500 text-white",
  laranja: "bg-orange-500 text-white",
  vermelho: "bg-red-600 text-white",
};

export const organizationColumns: DataTableColumn<OrganizationRow>[] = [
  {
    accessorKey: "name",
    header: "Nome",
    cell: ({ row }) => (
      <Link
        href={`/platform/organizations/${row.original.id}`}
        className="font-medium hover:underline"
      >
        {row.original.name}
      </Link>
    ),
  },
  {
    accessorKey: "slug",
    header: "Slug",
    cell: ({ row }) => (
      <span className="text-muted-foreground">{row.original.slug}</span>
    ),
  },
  {
    accessorKey: "planName",
    header: "Plano",
  },
  {
    accessorKey: "active",
    header: "Status",
    cell: ({ row }) => (
      <div className="flex flex-wrap gap-1">
        {row.original.active ? (
          <Badge className="bg-green-600 text-white">Ativa</Badge>
        ) : (
          <Badge variant="destructive">Suspensa</Badge>
        )}
        {row.original.isDemo && <Badge variant="secondary">Demo</Badge>}
      </div>
    ),
  },
  {
    accessorKey: "subscriptionStatusLabel",
    header: "Assinatura",
    cell: ({ row }) =>
      row.original.subscriptionStatusLabel ? (
        <Badge variant="outline">{row.original.subscriptionStatusLabel}</Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "membersCount",
    header: "Usuários",
  },
  {
    accessorKey: "propertiesCount",
    header: "Imóveis",
  },
  {
    accessorKey: "createdAt",
    header: "Criada em",
    cell: ({ row }) =>
      new Date(row.original.createdAt).toLocaleDateString("pt-BR"),
  },
  {
    accessorKey: "siteUrl",
    header: "Ver site",
    cell: ({ row }) => (
      <a
        href={row.original.siteUrl}
        target="_blank"
        rel="noopener noreferrer"
        className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground hover:underline"
      >
        <ExternalLink className="w-3.5 h-3.5" />
        Ver
      </a>
    ),
  },
  {
    accessorKey: "corUtilizacaoLimite",
    header: "Limite do plano",
    cell: ({ row }) =>
      row.original.corUtilizacaoLimite ? (
        <Badge className={VARIANTE_COR_LIMITE[row.original.corUtilizacaoLimite]}>
          {RÓTULO_COR_LIMITE[row.original.corUtilizacaoLimite]}
        </Badge>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
  {
    accessorKey: "temDominioPendente",
    header: "Pendências",
    cell: ({ row }) =>
      row.original.temDominioPendente ? (
        <span className="inline-flex items-center gap-1 text-sm text-amber-600">
          <AlertTriangle className="w-3.5 h-3.5" />
          Domínio pendente
        </span>
      ) : (
        <span className="text-muted-foreground">—</span>
      ),
  },
];
