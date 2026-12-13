"use server";

import { prisma, prismaPlatform } from "@/lib/prisma";
import { requirePlatformOperator } from "@/lib/platform/auth";
import { PAPEIS_PLATAFORMA_TUDO, temPapelPlataforma } from "@/lib/platform/authorization";
import { logPlatformActivity } from "@/lib/platform/audit";
import { logger } from "@/lib/logger";
import {
  reprocessamentoLegadoHabilitado,
  classificarMidiaPorExtensao,
  type InventarioFotosLegadas,
} from "@/lib/legacy-reprocess";
import { listarTodosObjetos, classificarOrfaos, type RelatorioOrfaos } from "@/lib/orphan-inventory";

async function exigirSuperAdmin() {
  const operador = await requirePlatformOperator();
  if (!temPapelPlataforma(operador.role, PAPEIS_PLATAFORMA_TUDO)) {
    throw new Error("Acesso negado: requer Super Admin.");
  }
  return operador;
}

// =======================================================================
// Fotos legadas — inventário (sempre disponível, só leitura) e
// reprocessamento sob demanda (infraestrutura preparada, DESLIGADA por
// padrão — ver reprocessamentoLegadoHabilitado em legacy-reprocess.ts)
// =======================================================================

export async function inventariarFotosLegadas(
  organizationId: string
): Promise<{ ok: true; inventario: InventarioFotosLegadas } | { ok: false; erro: string }> {
  await exigirSuperAdmin();

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { id: true },
  });
  if (!organizacao) return { ok: false, erro: "Organização não encontrada." };

  const midias = await prisma.media.findMany({
    where: { organizationId, type: "PHOTO" },
    select: { url: true },
  });

  return { ok: true, inventario: classificarMidiaPorExtensao(midias.map((m) => m.url)) };
}

/**
 * Reprocessamento real de fotos legadas de UMA organização — nesta
 * fase, SEMPRE recusa (reprocessamentoLegadoHabilitado() é false
 * enquanto LEGACY_REPROCESS_ENABLED não for definida explicitamente em
 * ambiente). Implementada para existir como infraestrutura preparada,
 * não para ser executada agora — nenhuma chamada real a esta função
 * reprocessa nada nesta rodada.
 */
export async function reprocessarFotosLegadas(
  organizationId: string,
  confirmacao: string
): Promise<{ ok: true; processadas: number } | { ok: false; erro: string }> {
  const operador = await exigirSuperAdmin();

  if (!reprocessamentoLegadoHabilitado()) {
    return {
      ok: false,
      erro:
        "Reprocessamento de imagens legadas está desabilitado nesta instância. Requer autorização operacional explícita (LEGACY_REPROCESS_ENABLED=true) antes de qualquer execução real.",
    };
  }

  const organizacao = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { slug: true },
  });
  if (!organizacao) return { ok: false, erro: "Organização não encontrada." };
  if (confirmacao !== organizacao.slug) {
    return { ok: false, erro: `Digite exatamente "${organizacao.slug}" para confirmar.` };
  }

  // Ponto de extensão deliberadamente não implementado nesta fase: a
  // trava acima já impede que este trecho seja alcançado em produção
  // sem decisão operacional explícita. Quando essa decisão existir, o
  // reprocessamento real (decode→rotate→resize→webp via
  // processarImagemImovel, upload do resultado, atualização de
  // Media.url, preservação do objeto antigo até confirmar o novo) deve
  // ser desenhado e aprovado como sua própria fase de implementação —
  // não como uma extensão não revisada deste gate.
  logger.info("Reprocessamento de fotos legadas solicitado mas não executado (ponto de extensão)", {
    organizationId,
    platformOperatorId: operador.id,
    modulo: "legacy-reprocess",
  });
  return { ok: false, erro: "Reprocessamento ainda não implementado — infraestrutura de autorização preparada." };
}

// =======================================================================
// Inventário de objetos órfãos (global, todo o bucket) — SÓ LEITURA
// =======================================================================

export async function inventariarObjetosOrfaos(): Promise<
  { ok: true; relatorio: RelatorioOrfaos } | { ok: false; erro: string }
> {
  const operador = await exigirSuperAdmin();

  const bucket = process.env.R2_BUCKET_NAME;
  const publicUrl = process.env.R2_PUBLIC_URL;
  if (!bucket || !publicUrl) return { ok: false, erro: "Storage não configurado." };

  try {
    // Media é tenant-scoped (TENANT_SCOPED_MODELS, src/lib/prisma.ts) —
    // uma consulta sem organizationId no where falha fechada por
    // design. Esta é exatamente a operação cross-tenant legítima que
    // justifica prismaPlatform (o client sem a extensão de escopo):
    // comparar TODO o bucket contra TODA a base, não contra uma
    // organização por vez.
    // Fase 120-finalização — estendido pra também cruzar contra
    // PropertyPresentationMaterial.url (pasta "materiais"), reduzindo o
    // falso positivo já documentado na Fase 120 (a primeira versão só
    // comparava Media, então um material de apresentação em uso podia
    // aparecer como "confiança média"). OrganizationBranding
    // (logo/favicon) e OrganizationSettings (hero) ainda não são
    // cruzados — mesma limitação conhecida, agora reduzida mas não
    // eliminada, documentada em
    // docs/tecnico/imagens/fase-120-finalizacao/03-VALIDACAO-120-E.md.
    const [objetos, organizacoes, midias, materiais] = await Promise.all([
      listarTodosObjetos(bucket),
      prismaPlatform.organization.findMany({ select: { id: true } }),
      prismaPlatform.media.findMany({ select: { url: true } }),
      prismaPlatform.propertyPresentationMaterial.findMany({ select: { url: true } }),
    ]);

    const organizacoesExistentes = new Set(organizacoes.map((o) => o.id));
    const chavesEmUso = new Set(
      [...midias, ...materiais]
        .filter((m) => m.url.startsWith(`${publicUrl}/`))
        .map((m) => m.url.slice(publicUrl.length + 1))
    );

    const relatorio = classificarOrfaos(objetos, organizacoesExistentes, chavesEmUso);

    await logPlatformActivity({
      platformOperatorId: operador.id,
      action: "STORAGE_ORPHAN_INVENTORY_RUN",
      entity: "PlatformStorageCleanupTask",
      metadata: {
        totalObjetosVarridos: relatorio.totalObjetosVarridos,
        altaConfianca: relatorio.altaConfianca.length,
        mediaConfianca: relatorio.mediaConfianca.length,
      },
    });

    return { ok: true, relatorio };
  } catch (erro) {
    logger.error("Falha ao inventariar objetos órfãos", erro, { modulo: "orphan-inventory" });
    return { ok: false, erro: "Não foi possível consultar o R2 agora." };
  }
}
