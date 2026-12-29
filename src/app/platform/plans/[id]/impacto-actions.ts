"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { logPlatformActivity } from "@/lib/platform/audit";
import { centavosDeReais } from "@/lib/plan-schema";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";
import { calcularImpactoPreco, calcularImpactoLimite, type AnaliseImpactoPreco, type AnaliseImpactoLimite } from "@/lib/platform/impacto-comercial";

export type EstadoAnaliseImpacto = ActionState & {
  impactoPreco?: AnaliseImpactoPreco;
  impactoLimites?: AnaliseImpactoLimite[];
};

function parseCentavos(raw: FormDataEntryValue | null): number | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  return centavosDeReais(raw);
}

function parseLimite(raw: FormDataEntryValue | null): number | null | undefined {
  if (typeof raw !== "string" || !raw.trim()) return undefined; // campo não preenchido = não mexer nesta feature
  if (raw.trim().toLowerCase() === "ilimitado") return null;
  const n = Number(raw);
  return Number.isInteger(n) && n >= 0 ? n : undefined;
}

// Fase 152.4 — SÓ ANÁLISE, nunca escreve nada. Usado antes de qualquer
// uma das 3 modalidades de aplicação (ver as outras actions neste
// arquivo) ou antes de editar limites em /editar.
export async function analisarImpacto(
  planId: string,
  _prevState: EstadoAnaliseImpacto,
  formData: FormData
): Promise<EstadoAnaliseImpacto> {
  await requirePlatformOperator();

  const novoPrecoCents = parseCentavos(formData.get("novoPrecoCentsRaw"));
  if (novoPrecoCents === null) return erroGenerico("Informe um novo preço mensal válido para analisar o impacto.");

  const novoLimitePROPERTIES = parseLimite(formData.get("PROPERTIES"));
  const novoLimiteUSERS = parseLimite(formData.get("USERS"));

  const [impactoPreco, ...impactoLimites] = await Promise.all([
    calcularImpactoPreco(planId, novoPrecoCents),
    ...(novoLimitePROPERTIES !== undefined ? [calcularImpactoLimite(planId, "PROPERTIES", novoLimitePROPERTIES)] : []),
    ...(novoLimiteUSERS !== undefined ? [calcularImpactoLimite(planId, "USERS", novoLimiteUSERS)] : []),
  ]);

  return { success: true, impactoPreco, impactoLimites };
}

// Modalidade "Manter preços anteriores para assinaturas existentes":
// CONGELA o preço atual de catálogo como override explícito pra toda
// organização deste plano que ainda não tenha override próprio, e só
// DEPOIS atualiza o preço de catálogo. Reaproveita
// priceMonthlyCentsOverride (Fase P.9) — nenhuma tabela nova.
export async function congelarPrecoEAtualizarCatalogo(
  planId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const novoPrecoCents = parseCentavos(formData.get("novoPrecoCentsRaw"));
  if (novoPrecoCents === null) return erroGenerico("Informe um novo preço mensal válido.");

  const plano = await prisma.plan.findUnique({ where: { id: planId }, select: { priceMonthlyCents: true } });
  if (!plano) return erroGenerico("Plano não encontrado.");

  const organizacoesSemOverride = await prisma.organization.findMany({
    where: { planId, priceMonthlyCentsOverride: null },
    select: { id: true },
  });

  await prisma.$transaction(async (tx) => {
    for (const org of organizacoesSemOverride) {
      await tx.organization.update({
        where: { id: org.id },
        data: { priceMonthlyCentsOverride: plano.priceMonthlyCents },
      });
    }
    await tx.plan.update({ where: { id: planId }, data: { priceMonthlyCents: novoPrecoCents } });
  });

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "PLAN_PRICE_UPDATED_WITH_GRANDFATHERING",
    entity: "Plan",
    entityId: planId,
    metadata: {
      precoAntesCents: plano.priceMonthlyCents,
      precoDepoisCents: novoPrecoCents,
      organizacoesComPrecoPreservado: organizacoesSemOverride.length,
    },
  });

  revalidatePath(`/platform/plans/${planId}`);
  revalidatePath("/platform/plans");
  return sucesso(
    `Catálogo atualizado para R$ ${(novoPrecoCents / 100).toFixed(2)}. ${organizacoesSemOverride.length} organização${organizacoesSemOverride.length === 1 ? "" : "ões"} tiveram o preço anterior preservado via override individual.`
  );
}

// Modalidade "Aplicar a organizações selecionadas": NUNCA toca
// Plan.priceMonthlyCents — só grava priceMonthlyCentsOverride nas
// organizações escolhidas, mesmo mecanismo que um operador já usa
// manualmente pela aba Financeiro de uma organização (OverridesForm),
// aqui em lote a partir da ficha do plano.
export async function aplicarPrecoAOrganizacoesSelecionadas(
  planId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const novoPrecoCents = parseCentavos(formData.get("novoPrecoCentsRaw"));
  if (novoPrecoCents === null) return erroGenerico("Informe um novo preço mensal válido.");

  const organizationIds = formData.getAll("organizationIds").filter((v): v is string => typeof v === "string");
  if (organizationIds.length === 0) return erroGenerico("Selecione ao menos uma organização.");

  // organizationId precisa pertencer a ESTE plano — nunca aplica um
  // preço deste plano numa organização de outro plano por engano.
  const organizacoesValidas = await prisma.organization.findMany({
    where: { id: { in: organizationIds }, planId },
    select: { id: true, priceMonthlyCentsOverride: true },
  });
  if (organizacoesValidas.length === 0) return erroGenerico("Nenhuma organização válida selecionada para este plano.");

  await prisma.$transaction(
    organizacoesValidas.map((org) =>
      prisma.organization.update({ where: { id: org.id }, data: { priceMonthlyCentsOverride: novoPrecoCents } })
    )
  );

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: "ORGANIZATION_PRICE_OVERRIDE_APPLIED_BULK",
    entity: "Plan",
    entityId: planId,
    metadata: { novoPrecoCents, quantidadeOrganizacoes: organizacoesValidas.length },
  });

  revalidatePath(`/platform/plans/${planId}`);
  return sucesso(`Preço aplicado a ${organizacoesValidas.length} organização${organizacoesValidas.length === 1 ? "" : "ões"} selecionada${organizacoesValidas.length === 1 ? "" : "s"}.`);
}
