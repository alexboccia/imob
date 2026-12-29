import Link from "next/link";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { prisma } from "@/lib/prisma";
import { getSiteUrl, resolverBasePath } from "@/lib/site-url";
import {
  interpretarPaginacao,
  interpretarFiltros,
  normalizarBusca,
} from "@/lib/pagination";
import { Button } from "@/components/ui/button";
import { DataTable } from "@/components/admin/data-table/DataTable";
import { FiltroDropdown } from "@/components/admin/data-table/FiltroDropdown";
import { organizationColumns, type OrganizationRow } from "./columns";
import { IndicadoresOrganizacoes } from "./IndicadoresOrganizacoes";
import { VisualizacaoToggle } from "./VisualizacaoToggle";
import { CardsOrganizacoes } from "./CardsOrganizacoes";
import { buscarIndicadoresOrganizacoes } from "@/lib/platform/organizations-dashboard";
import {
  limiteEfetivoDoCatalogo,
  FEATURE_PROPERTIES,
  FEATURE_USERS,
} from "@/lib/entitlements";
import { corUtilizacaoLimiteMaisCritico } from "@/lib/platform/utilizacao-plano";
import type { Prisma } from "@/generated/prisma/client";

type SearchParams = {
  page?: string;
  pageSize?: string;
  search?: string;
  filters?: string;
};

export default async function PlatformOrganizationsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  await requirePlatformOperator();
  const params = await searchParams;

  const { page, pageSize, skip, take } = interpretarPaginacao(params);
  const busca = normalizarBusca(params.search);
  const filtros = interpretarFiltros(params.filters, [
    "status",
    "planId",
    "demo",
    "assinatura",
    "pendencias",
  ] as const);

  // Organization não é tenant-scoped — consulta direto via `prisma`, sem
  // bypass, sem withOrganization(). A paginação acontece toda no
  // Postgres (skip/take), nunca carregando a lista inteira pro front.
  const where: Prisma.OrganizationWhereInput = {
    ...(busca
      ? {
          OR: [
            { name: { contains: busca, mode: "insensitive" } },
            { slug: { contains: busca, mode: "insensitive" } },
          ],
        }
      : {}),
    ...(filtros.status === "active" ? { active: true } : {}),
    ...(filtros.status === "suspended" ? { active: false } : {}),
    ...(filtros.planId ? { planId: filtros.planId } : {}),
    // Fase 126 (preparação da Imobiliária Demo) — organizações de
    // demonstração ficam OCULTAS por padrão (comportamento sem o
    // filtro), nunca misturadas com organizações reais sem que alguém
    // peça explicitamente para ver. "mostrar" é a única forma de
    // revelá-las — nenhum outro valor do filtro afeta isto.
    ...(filtros.demo === "mostrar" ? {} : { isDemo: false }),
    ...(filtros.assinatura
      ? { subscriptions: { some: { status: filtros.assinatura as never } } }
      : {}),
    ...(filtros.pendencias === "sim"
      ? { domains: { some: { status: "PENDING" } } }
      : {}),
  };

  const RÓTULO_STATUS_ASSINATURA: Record<string, string> = {
    TRIALING: "Trial",
    ACTIVE: "Ativa",
    PAST_DUE: "Em atraso",
    CANCELED: "Cancelada",
  };

  const [organizations, totalCount, planos, indicadores] = await Promise.all([
    prisma.organization.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip,
      take,
      select: {
        id: true,
        name: true,
        slug: true,
        active: true,
        isDemo: true,
        createdAt: true,
        plan: { select: { name: true, planLimits: true } },
        limitOverrides: true,
        _count: { select: { members: true, properties: true } },
        // Mais recente por createdAt — organização pode ter histórico de
        // assinaturas (ex: trial→ativa), só a situação atual importa aqui.
        subscriptions: { orderBy: { createdAt: "desc" }, take: 1, select: { status: true } },
        domains: { where: { status: "PENDING" }, select: { id: true }, take: 1 },
      },
    }),
    prisma.organization.count({ where }),
    prisma.plan.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } }),
    buscarIndicadoresOrganizacoes(),
  ]);

  // Fase 151.3 — "perto do limite" calculado SÓ com dados já carregados
  // na mesma consulta paginada acima (_count, plan.planLimits,
  // limitOverrides) — nenhuma query extra por organização. Reaproveita
  // limiteEfetivoDoCatalogo (entitlements.ts) pra nunca duplicar a
  // semântica de override vs. herança do plano.
  const linhas: OrganizationRow[] = organizations.map((org) => {
    const limiteProperties = limiteEfetivoDoCatalogo(org.limitOverrides, org.plan.planLimits, FEATURE_PROPERTIES);
    const limiteUsers = limiteEfetivoDoCatalogo(org.limitOverrides, org.plan.planLimits, FEATURE_USERS);
    const corLimite = corUtilizacaoLimiteMaisCritico([
      { total: org._count.properties, limite: limiteProperties },
      { total: org._count.members, limite: limiteUsers },
    ]);

    return {
      id: org.id,
      name: org.name,
      slug: org.slug,
      planName: org.plan.name,
      active: org.active,
      isDemo: org.isDemo,
      subscriptionStatusLabel: org.subscriptions[0]
        ? (RÓTULO_STATUS_ASSINATURA[org.subscriptions[0].status] ?? org.subscriptions[0].status)
        : null,
      membersCount: org._count.members,
      propertiesCount: org._count.properties,
      temDominioPendente: org.domains.length > 0,
      corUtilizacaoLimite: corLimite,
      createdAt: org.createdAt.toISOString(),
      // resolverBasePath/getSiteUrl calculados aqui (server) e não em
      // columns.tsx ("use client") — PUBLIC_ORG_SLUG não tem prefixo
      // NEXT_PUBLIC_, não estaria disponível no bundle do client.
      siteUrl: getSiteUrl(resolverBasePath(org.slug) || "/"),
    };
  });

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h1 className="text-2xl font-semibold">Organizações</h1>
        <Button nativeButton={false} render={<Link href="/platform/organizations/nova" />}>
          + Nova organization
        </Button>
      </div>

      <IndicadoresOrganizacoes dados={indicadores} />

      <div className="mb-3 flex flex-wrap gap-2">
        <FiltroDropdown
          chave="status"
          label="Status"
          opcoes={[
            { value: "active", label: "Ativa" },
            { value: "suspended", label: "Suspensa" },
          ]}
        />
        <FiltroDropdown
          chave="planId"
          label="Plano"
          opcoes={planos.map((p) => ({ value: p.id, label: p.name }))}
        />
        <FiltroDropdown
          chave="assinatura"
          label="Assinatura"
          opcoes={[
            { value: "TRIALING", label: "Trial" },
            { value: "ACTIVE", label: "Ativa" },
            { value: "PAST_DUE", label: "Em atraso" },
            { value: "CANCELED", label: "Cancelada" },
          ]}
        />
        <FiltroDropdown
          chave="pendencias"
          label="Pendências"
          opcoes={[{ value: "sim", label: "Com domínio pendente" }]}
        />
        <FiltroDropdown
          chave="demo"
          label="Demonstração"
          opcoes={[{ value: "mostrar", label: "Mostrar organizações demo" }]}
        />
      </div>

      <VisualizacaoToggle
        tabela={
          <DataTable
            columns={organizationColumns}
            data={linhas}
            totalCount={totalCount}
            page={page}
            pageSize={pageSize}
            searchPlaceholder="Buscar por nome ou slug..."
            emptyMessage="Nenhuma organization cadastrada ainda."
          />
        }
        cards={<CardsOrganizacoes linhas={linhas} />}
      />
    </div>
  );
}
