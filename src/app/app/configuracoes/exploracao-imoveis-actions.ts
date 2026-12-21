"use server";

// Fase 146 — configuração de "Exploração de imóveis" (site público) por
// organização. Mesmo padrão de validacao-imoveis-actions.ts: leitura
// cacheada ao lado da escrita, mesmo portão de permissão, log de
// auditoria na mesma transação da escrita.

import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { auth } from "@/lib/auth";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CONFIGURACOES } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import { logActivity } from "@/lib/activity-log";
import { tagConfiguracao } from "@/lib/cache-tags";
import {
  CATEGORIAS_EXPLORACAO_VALIDAS,
  categoriaExploracaoValida,
  type CategoriaExploracao,
} from "@/lib/exploracao-imoveis-config";

export async function salvarConfiguracaoExploracaoImoveis(
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const session = await auth();
  if (!session) redirect("/app/login");
  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CONFIGURACOES)) {
    return erroAcessoNegado();
  }

  const organizationId = await requireOrganizationId();

  const ativo = formData.get("exploreImoveisEnabled") === "on";
  const categorias = formData
    .getAll("exploreImoveisCategorias")
    .filter((v): v is string => typeof v === "string")
    .filter(categoriaExploracaoValida) as CategoriaExploracao[];

  // Regra explícita do pedido: ativa sem nenhuma categoria marcada não é
  // um estado válido — nunca uma seção vazia no ar.
  if (ativo && categorias.length === 0) {
    return erroGenerico("Selecione ao menos uma categoria para exibir no site público.");
  }

  // Ordem escolhida na tela = ordem das abas no site (ver comentário do
  // campo no schema) — preserva a ordem fixa do catálogo
  // (CATEGORIAS_EXPLORACAO_VALIDAS), não a ordem de clique do mouse.
  const categoriasOrdenadas = CATEGORIAS_EXPLORACAO_VALIDAS.filter((c) =>
    categorias.includes(c)
  );

  await withOrganization(organizationId, async () => {
    const anterior = await prisma.organizationSettings.findUnique({
      where: { organizationId },
      select: { exploreImoveisEnabled: true, exploreImoveisCategorias: true },
    });

    await prisma.$transaction(async (tx) => {
      await tx.organizationSettings.upsert({
        where: { organizationId },
        update: { exploreImoveisEnabled: ativo, exploreImoveisCategorias: categoriasOrdenadas },
        create: {
          organizationId,
          exploreImoveisEnabled: ativo,
          exploreImoveisCategorias: categoriasOrdenadas,
        },
      });

      await logActivity(
        {
          organizationId,
          userId: session.user.id,
          entity: "OrganizationSettings",
          action: "explore_imoveis_settings_updated",
          payload: {
            exploreImoveisEnabledAntes: anterior?.exploreImoveisEnabled ?? false,
            exploreImoveisEnabledDepois: ativo,
            exploreImoveisCategoriasAntes: (anterior?.exploreImoveisCategorias ?? []).join(","),
            exploreImoveisCategoriasDepois: categoriasOrdenadas.join(","),
          },
        },
        tx
      );
    });
  });

  updateTag(tagConfiguracao(organizationId));
  return sucesso("Configuração de exploração de imóveis salva.");
}
