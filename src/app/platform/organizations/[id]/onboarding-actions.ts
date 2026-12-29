"use server";

import { revalidatePath } from "next/cache";
import { prisma } from "@/lib/prisma";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { logPlatformActivity } from "@/lib/platform/audit";
import { type ActionState, erroAcessoNegado, erroGenerico, sucesso } from "@/lib/action-result";

// Fase 151.4 — as 2 únicas etapas genuinamente MANUAIS do onboarding
// (treinamento do cliente, implantação concluída), mais a marcação de
// "domínio personalizado não aplicável". Tudo em OnboardingManualStep
// (tabela nova, puramente aditiva) — nenhuma etapa automática grava
// nada aqui (continuam calculadas por resolverOnboarding).
const CHAVES_PERMITIDAS = ["treinamento_cliente", "implantacao_concluida", "dominio_personalizado"] as const;
type ChaveEtapaManual = (typeof CHAVES_PERMITIDAS)[number];

function chaveValida(valor: FormDataEntryValue | null): valor is ChaveEtapaManual {
  return typeof valor === "string" && (CHAVES_PERMITIDAS as readonly string[]).includes(valor);
}

// Alterna concluído/pendente de uma etapa manual (treinamento ou
// implantação), com observação opcional do operador.
export async function marcarEtapaOnboarding(
  organizationId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const chaveRaw = formData.get("chave");
  if (!chaveValida(chaveRaw) || chaveRaw === "dominio_personalizado") {
    return erroGenerico("Etapa inválida.");
  }
  const chave = chaveRaw;

  const concluir = formData.get("concluir") === "true";
  const observacoesRaw = formData.get("observacoes");
  const observacoes = typeof observacoesRaw === "string" && observacoesRaw.trim() ? observacoesRaw.trim() : null;

  const organizacao = await prisma.organization.findUnique({ where: { id: organizationId }, select: { id: true } });
  if (!organizacao) return erroGenerico("Organization não encontrada.");

  const anterior = await prisma.onboardingManualStep.findUnique({
    where: { organizationId_chave: { organizationId, chave } },
  });

  await prisma.onboardingManualStep.upsert({
    where: { organizationId_chave: { organizationId, chave } },
    create: {
      organizationId,
      chave,
      concluidoEm: concluir ? new Date() : null,
      observacoes,
      platformOperatorId: operador.id,
    },
    update: {
      concluidoEm: concluir ? new Date() : null,
      observacoes,
      platformOperatorId: operador.id,
    },
  });

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: concluir ? "ONBOARDING_STEP_COMPLETED" : "ONBOARDING_STEP_REOPENED",
    entity: "Organization",
    entityId: organizationId,
    organizationId,
    metadata: {
      chave,
      concluidoEmAntes: anterior?.concluidoEm?.toISOString() ?? null,
      concluidoEmDepois: concluir ? new Date().toISOString() : null,
      observacoes,
    },
  });

  revalidatePath(`/platform/organizations/${organizationId}`);
  return sucesso(concluir ? "Etapa marcada como concluída." : "Etapa reaberta.");
}

// Marca (ou desmarca) "domínio personalizado" como não aplicável a esta
// organização — ela usa o subdomínio padrão de propósito, não vai
// contratar domínio próprio. Nunca sobrescreve um domínio já cadastrado
// (ver calcularOnboarding: cadastrado sempre vence a marcação).
export async function marcarDominioNaoAplicavel(
  organizationId: string,
  _prevState: ActionState,
  formData: FormData
): Promise<ActionState> {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) return erroAcessoNegado();

  const naoAplicavel = formData.get("naoAplicavel") === "true";

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true, domains: { where: { type: "CUSTOM" }, select: { id: true }, take: 1 } },
  });
  if (!organizacao) return erroGenerico("Organization não encontrada.");
  if (organizacao.domains.length > 0 && naoAplicavel) {
    return erroGenerico("Esta organização já tem um domínio personalizado cadastrado — não pode ser marcada como não aplicável.");
  }

  await prisma.onboardingManualStep.upsert({
    where: { organizationId_chave: { organizationId, chave: "dominio_personalizado" } },
    create: { organizationId, chave: "dominio_personalizado", naoAplicavel, platformOperatorId: operador.id },
    update: { naoAplicavel, platformOperatorId: operador.id },
  });

  await logPlatformActivity({
    platformOperatorId: operador.id,
    action: naoAplicavel ? "ONBOARDING_DOMAIN_MARKED_NOT_APPLICABLE" : "ONBOARDING_DOMAIN_APPLICABLE_AGAIN",
    entity: "Organization",
    entityId: organizationId,
    organizationId,
    metadata: { naoAplicavel },
  });

  revalidatePath(`/platform/organizations/${organizationId}`);
  return sucesso(naoAplicavel ? "Domínio personalizado marcado como não aplicável." : "Domínio voltou a ser aplicável.");
}
