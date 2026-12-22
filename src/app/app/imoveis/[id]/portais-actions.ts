"use server";

// Fase 148 — seleção manual de portais por imóvel ("Portais de
// divulgação" na ficha). Nome deliberadamente diferente da seção
// "Divulgação" que já existe em ImovelForm.tsx (selos/vitrine
// editorial do site PRÓPRIO) — são conceitos diferentes (um é
// marcação interna, o outro é publicação em site de TERCEIROS), e
// reusar o nome confundiria as duas.

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { IntegrationProvider } from "@/generated/prisma/enums";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CONFIGURACOES } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import { listarProvedores, obterProvedor } from "@/lib/integracoes/provedores";
import { avaliarElegibilidade } from "@/lib/integracoes/elegibilidade";
import { SELECT_IMOVEL_PARA_FEED } from "@/lib/integracoes/imovel-para-feed";

export type StatusPortalImovel = {
  provider: IntegrationProvider;
  habilitadoPelaOrganizacao: boolean;
  autoPublish: boolean;
  status: "SELECTED" | "EXPORTED" | "PENDING" | "WITHDRAWN" | "NAO_SELECIONADO";
  lastExportedAt: Date | null;
  lastError: string | null;
  elegivel: boolean;
  camposPendentes: string[];
};

export async function buscarStatusPortaisDoImovel(
  organizationId: string,
  propertyId: string
): Promise<StatusPortalImovel[]> {
  return withOrganization(organizationId, async () => {
    const [integracoes, selecoes, imovel] = await Promise.all([
      prisma.organizationIntegration.findMany({
        where: { organizationId },
        select: { provider: true, enabled: true, autoPublish: true },
      }),
      prisma.portalListing.findMany({
        where: { organizationId, propertyId },
        select: { provider: true, status: true, lastExportedAt: true, lastError: true },
      }),
      // findUnique, não findUniqueOrThrow: esta função roda dentro do
      // MESMO Promise.all que busca o imóvel pra página inteira
      // (ver page.tsx) — se o id não existir (409/404 genuíno, ou uma
      // corrida de exclusão concorrente em teste), quem decide o que
      // fazer é o `if (!imovel) notFound()` já existente ali, não um
      // throw não tratado aqui que derrubaria a renderização inteira
      // antes mesmo de chegar nesse `notFound()`.
      prisma.property.findUnique({
        where: { id: propertyId, organizationId },
        select: SELECT_IMOVEL_PARA_FEED,
      }),
    ]);

    if (!imovel) return [];

    const porProviderIntegracao = new Map(integracoes.map((i) => [i.provider, i]));
    const porProviderSelecao = new Map(selecoes.map((s) => [s.provider, s]));

    return listarProvedores()
      .filter((p) => porProviderIntegracao.get(p.id)?.enabled)
      .map((provedor) => {
        const integracao = porProviderIntegracao.get(provedor.id)!;
        const selecao = porProviderSelecao.get(provedor.id);
        const { elegivel, camposPendentes } = avaliarElegibilidade(imovel, provedor.id);

        return {
          provider: provedor.id,
          habilitadoPelaOrganizacao: true,
          autoPublish: integracao.autoPublish,
          status: selecao?.status ?? "NAO_SELECIONADO",
          lastExportedAt: selecao?.lastExportedAt ?? null,
          lastError: selecao?.lastError ?? null,
          elegivel,
          camposPendentes,
        };
      });
  });
}

async function autorizarEObterOrganizationId() {
  const session = await auth();
  if (!session) redirect("/app/login");
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CONFIGURACOES)) {
    return { erro: erroAcessoNegado() as ActionState, organizationId: null };
  }
  return { erro: null, organizationId: await requireOrganizationId() };
}

/** Seleciona o imóvel para divulgação num portal (modo manual). */
export async function selecionarPortal(
  propertyId: string,
  provider: IntegrationProvider,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: ActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData
): Promise<ActionState> {
  const { erro, organizationId } = await autorizarEObterOrganizationId();
  if (erro) return erro;

  const provedor = obterProvedor(provider);
  if (provedor.formato === null) {
    return erroGenerico("Este portal ainda não tem especificação pública de feed.");
  }

  await withOrganization(organizationId!, () =>
    prisma.portalListing.upsert({
      where: {
        propertyId_provider: { propertyId, provider },
        organizationId: organizationId!,
      },
      create: { organizationId: organizationId!, propertyId, provider, status: "SELECTED" },
      update: { status: "SELECTED", withdrawnAt: null },
    })
  );

  revalidatePath(`/app/imoveis/${propertyId}`);
  return sucesso(`Selecionado para ${provedor.nome}.`);
}

/** Retira o imóvel de um portal — some do próximo feed gerado. */
export async function retirarPortal(
  propertyId: string,
  provider: IntegrationProvider,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _prevState: ActionState,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _formData: FormData
): Promise<ActionState> {
  const { erro, organizationId } = await autorizarEObterOrganizationId();
  if (erro) return erro;

  await withOrganization(organizationId!, () =>
    prisma.portalListing.updateMany({
      where: { organizationId: organizationId!, propertyId, provider },
      data: { status: "WITHDRAWN", withdrawnAt: new Date() },
    })
  );

  revalidatePath(`/app/imoveis/${propertyId}`);
  return sucesso(`Retirado de ${obterProvedor(provider).nome}.`);
}
