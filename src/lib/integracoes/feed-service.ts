import type { IntegrationProvider } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { visibilidadePublica } from "@/lib/visibilidade-imovel";
import { hashTokenFeed } from "./token";
import { obterProvedor } from "./provedores";
import { avaliarElegibilidade } from "./elegibilidade";
import { SELECT_IMOVEL_PARA_FEED } from "./imovel-para-feed";
import { gerarFeedVrsync } from "./feeds/vrsync";
import { gerarFeedCreci } from "./feeds/creci";

export type IntegracaoResolvida = {
  organizationId: string;
  organizationIsDemo: boolean;
  provider: IntegrationProvider;
  autoPublish: boolean;
  creci: string | null;
  contactName: string | null;
  contactEmail: string | null;
  contactPhone: string | null;
};

/**
 * Resolve o token bruto da URL (nunca o hash) pra configuração de
 * integração. null = token inválido OU integração desabilitada — o
 * chamador trata as duas situações da mesma forma (nunca revela qual
 * das duas foi, pra não dar pista a quem está adivinhando tokens).
 */
export async function resolverIntegracaoPorToken(
  provider: IntegrationProvider,
  tokenBruto: string
): Promise<IntegracaoResolvida | null> {
  const integracao = await prisma.organizationIntegration.findUnique({
    where: { feedTokenHash: hashTokenFeed(tokenBruto) },
    select: {
      organizationId: true,
      provider: true,
      enabled: true,
      autoPublish: true,
      creci: true,
      contactName: true,
      contactEmail: true,
      contactPhone: true,
      organization: { select: { isDemo: true } },
    },
  });

  if (!integracao || !integracao.enabled || integracao.provider !== provider) return null;

  return {
    organizationId: integracao.organizationId,
    organizationIsDemo: integracao.organization.isDemo,
    provider: integracao.provider,
    autoPublish: integracao.autoPublish,
    creci: integracao.creci,
    contactName: integracao.contactName,
    contactEmail: integracao.contactEmail,
    contactPhone: integracao.contactPhone,
  };
}

export type ResultadoFeed = { xml: string; totalExportados: number; totalPendentes: number };

/**
 * Gera o XML e PERSISTE o efeito colateral (status EXPORTED/PENDING em
 * PortalListing). `permitirDemo` é a única porta de saída de uma
 * organização isDemo=true: a rota pública de feed (lida por portais
 * externos reais) SEMPRE chama com false, então uma organização Demo
 * nunca tem conteúdo de verdade saindo por uma URL alcançável de fora —
 * só a prévia autenticada em /app (Central de Integrações) chama com
 * true, exatamente como a Fase 145 já estabeleceu para proprietários.
 */
export async function gerarFeedParaIntegracao(
  integracao: IntegracaoResolvida,
  options: { permitirDemo: boolean }
): Promise<ResultadoFeed | null> {
  if (integracao.organizationIsDemo && !options.permitirDemo) return null;

  const provedor = obterProvedor(integracao.provider);
  if (provedor.formato === null) return null;

  const candidatos = await prisma.property.findMany({
    where: integracao.autoPublish
      ? visibilidadePublica(integracao.organizationId)
      : {
          ...visibilidadePublica(integracao.organizationId),
          portalListings: {
            some: {
              provider: integracao.provider,
              status: { in: ["SELECTED", "EXPORTED", "PENDING"] },
            },
          },
        },
    select: SELECT_IMOVEL_PARA_FEED,
  });

  const elegiveis: typeof candidatos = [];
  const pendentes: Array<{ id: string; motivo: string }> = [];

  for (const imovel of candidatos) {
    const { elegivel, camposPendentes } = avaliarElegibilidade(imovel, integracao.provider);
    if (elegivel) {
      elegiveis.push(imovel);
    } else {
      pendentes.push({ id: imovel.id, motivo: camposPendentes.join("; ") });
    }
  }

  const xml =
    provedor.formato === "VRSYNC"
      ? gerarFeedVrsync(
          {
            provider: provedor.nome,
            contactName: integracao.contactName,
            contactEmail: integracao.contactEmail,
            contactPhone: integracao.contactPhone,
          },
          elegiveis
        )
      : gerarFeedCreci(integracao.creci ?? "", elegiveis);

  await persistirStatus(integracao, elegiveis.map((i) => i.id), pendentes);

  return { xml, totalExportados: elegiveis.length, totalPendentes: pendentes.length };
}

async function persistirStatus(
  integracao: IntegracaoResolvida,
  idsExportados: string[],
  pendentes: Array<{ id: string; motivo: string }>
) {
  const agora = new Date();

  await Promise.all([
    ...idsExportados.map((propertyId) =>
      prisma.portalListing.upsert({
        where: {
          propertyId_provider: { propertyId, provider: integracao.provider },
          organizationId: integracao.organizationId,
        },
        create: {
          organizationId: integracao.organizationId,
          propertyId,
          provider: integracao.provider,
          status: "EXPORTED",
          lastExportedAt: agora,
          lastError: null,
        },
        update: { status: "EXPORTED", lastExportedAt: agora, lastError: null },
      })
    ),
    ...pendentes.map(({ id: propertyId, motivo }) =>
      prisma.portalListing.upsert({
        where: {
          propertyId_provider: { propertyId, provider: integracao.provider },
          organizationId: integracao.organizationId,
        },
        create: {
          organizationId: integracao.organizationId,
          propertyId,
          provider: integracao.provider,
          status: "PENDING",
          lastError: motivo,
        },
        update: { status: "PENDING", lastError: motivo },
      })
    ),
  ]);

  await prisma.integrationLog.create({
    data: {
      organizationId: integracao.organizationId,
      provider: integracao.provider,
      action: "FEED_GENERATED",
      message: `${idsExportados.length} exportado(s), ${pendentes.length} pendente(s)`,
    },
  });
}
