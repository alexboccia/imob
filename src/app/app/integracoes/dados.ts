import type { IntegrationProvider, PortalListingStatus } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { listarProvedores } from "@/lib/integracoes/provedores";

export type VisaoGeralPortal = {
  provider: IntegrationProvider;
  enabled: boolean;
  autoPublish: boolean;
  contagemPorStatus: Record<PortalListingStatus, number>;
};

export type ImovelComPendencia = {
  propertyId: string;
  propertyTitle: string;
  provider: IntegrationProvider;
  lastError: string | null;
};

export type EventoIntegracao = {
  id: string;
  provider: IntegrationProvider;
  action: string;
  message: string | null;
  propertyTitle: string | null;
  createdAt: Date;
};

/** Visão geral por portal: habilitado/automático e contagem por status. */
export async function buscarVisaoGeralPortais(organizationId: string): Promise<VisaoGeralPortal[]> {
  return withOrganization(organizationId, async () => {
    const [integracoes, agrupado] = await Promise.all([
      prisma.organizationIntegration.findMany({
        where: { organizationId },
        select: { provider: true, enabled: true, autoPublish: true },
      }),
      prisma.portalListing.groupBy({
        by: ["provider", "status"],
        where: { organizationId },
        _count: { _all: true },
      }),
    ]);

    const porProvider = new Map(integracoes.map((i) => [i.provider, i]));

    return listarProvedores()
      .filter((p) => porProvider.get(p.id)?.enabled)
      .map((provedor) => {
        const integracao = porProvider.get(provedor.id)!;
        const contagemPorStatus = {
          SELECTED: 0,
          EXPORTED: 0,
          PENDING: 0,
          WITHDRAWN: 0,
        } as Record<PortalListingStatus, number>;
        for (const linha of agrupado) {
          if (linha.provider === provedor.id) {
            contagemPorStatus[linha.status] = linha._count._all;
          }
        }
        return {
          provider: provedor.id,
          enabled: integracao.enabled,
          autoPublish: integracao.autoPublish,
          contagemPorStatus,
        };
      });
  });
}

/** Imóveis com pendência (PENDING) em algum portal, para a Central resolver sem precisar abrir cada ficha. */
export async function buscarImoveisComPendencia(organizationId: string): Promise<ImovelComPendencia[]> {
  return withOrganization(organizationId, async () => {
    const pendencias = await prisma.portalListing.findMany({
      where: { organizationId, status: "PENDING" },
      orderBy: { lastExportedAt: "desc" },
      take: 50,
      select: {
        propertyId: true,
        provider: true,
        lastError: true,
        property: { select: { title: true } },
      },
    });
    return pendencias.map((p) => ({
      propertyId: p.propertyId,
      propertyTitle: p.property.title,
      provider: p.provider,
      lastError: p.lastError,
    }));
  });
}

/** Últimos eventos de auditoria (habilitar/desabilitar/gerar feed/erro). */
export async function buscarHistoricoIntegracoes(organizationId: string): Promise<EventoIntegracao[]> {
  return withOrganization(organizationId, async () => {
    const eventos = await prisma.integrationLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 30,
      select: {
        id: true,
        provider: true,
        action: true,
        message: true,
        createdAt: true,
        propertyId: true,
      },
    });

    const propertyIds = [...new Set(eventos.map((e) => e.propertyId).filter((id): id is string => !!id))];
    const propriedades = propertyIds.length
      ? await prisma.property.findMany({
          where: { organizationId, id: { in: propertyIds } },
          select: { id: true, title: true },
        })
      : [];
    const tituloPorId = new Map(propriedades.map((p) => [p.id, p.title]));

    return eventos.map((e) => ({
      id: e.id,
      provider: e.provider,
      action: e.action,
      message: e.message,
      propertyTitle: e.propertyId ? (tituloPorId.get(e.propertyId) ?? null) : null,
      createdAt: e.createdAt,
    }));
  });
}
