import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { logActivity, diffAuditavel } from "@/lib/activity-log";

// =======================================================================
// Aprovação administrativa (Fase 145-C)
// =======================================================================
// É a ÚNICA via que escreve em `Property` a partir de uma validação —
// src/lib/validacao-imovel/resposta.ts (resposta do proprietário) nunca
// o faz, de propósito (ver o comentário daquele arquivo). Tudo aqui
// roda numa ÚNICA transação: atualização do imóvel (quando houver),
// mudança de status da solicitação e log de auditoria são atômicos —
// se qualquer um falhar, os três revertem juntos.

// Campos de PropertyValidationRequest.alteracoesPropostas que
// correspondem a colunas reais de Property — "observacoes" fica de
// fora de propósito (é só um comentário do proprietário, não um campo
// do cadastro).
const CAMPOS_APLICAVEIS = [
  "price",
  "rentPrice",
  "condoFee",
  "propertyTax",
  "totalArea",
  "privateArea",
  "bedrooms",
  "suites",
  "bathrooms",
  "parkingSpots",
] as const;
type CampoAplicavel = (typeof CAMPOS_APLICAVEIS)[number];

function ehCampoAplicavel(campo: string): campo is CampoAplicavel {
  return (CAMPOS_APLICAVEIS as readonly string[]).includes(campo);
}

// Decisões do proprietário que viram uma mudança de STATUS do imóvel
// quando aprovadas (não um campo numérico) — ver PropertyStatus no
// schema. REMOVER_ANUNCIO não muda o status: arquiva (ver abaixo),
// nunca exclui definitivamente.
const STATUS_POR_DECISAO: Partial<Record<string, string>> = {
  VENDIDO: "SOLD",
  ALUGADO: "RENTED",
  INDISPONIVEL: "INACTIVE",
};

export type ConflitoCampo = { campo: string; noSnapshot: unknown; atual: unknown };

export type ResultadoRevisao =
  | { ok: true; aplicado: boolean }
  | { ok: false; erro: string; conflitos?: ConflitoCampo[] };

type AcaoRevisao =
  | { tipo: "aprovar_tudo" }
  | { tipo: "aprovar_parcial"; campos: string[] }
  | { tipo: "rejeitar"; justificativa: string }
  | { tipo: "confirmar_sem_alteracao" };

export function normalizar(valor: unknown): string | number | boolean | null {
  if (valor === null || valor === undefined) return null;
  if (typeof valor === "object" && "toNumber" in (valor as object)) {
    return (valor as { toNumber(): number }).toNumber();
  }
  if (valor instanceof Date) return valor.toISOString();
  return valor as string | number | boolean;
}

/**
 * Detecta se o imóvel foi editado por fora desde que a solicitação foi
 * criada: compara o valor ATUAL de cada campo que a revisão tocaria
 * contra o que estava no `snapshotDados` (capturado na criação). Se
 * algum deles divergir, há um terceiro valor em jogo (o que o corretor
 * mudou manualmente nesse meio tempo) que nem o proprietário nem o
 * revisor viram — a revisão é recusada e precisa ser refeita olhando o
 * dado atual, nunca sobrescrita silenciosamente.
 */
export function detectarConflitos(
  snapshot: Record<string, unknown>,
  atual: Record<string, unknown>,
  campos: readonly string[]
): ConflitoCampo[] {
  const conflitos: ConflitoCampo[] = [];
  for (const campo of campos) {
    if (!(campo in snapshot)) continue;
    const noSnapshot = normalizar(snapshot[campo]);
    const valorAtual = normalizar(atual[campo]);
    if (noSnapshot !== valorAtual) {
      conflitos.push({ campo, noSnapshot, atual: valorAtual });
    }
  }
  return conflitos;
}

export async function revisarValidacao(opcoes: {
  organizationId: string;
  requestId: string;
  actorUserId: string;
  actorMemberId: string | null;
  acao: AcaoRevisao;
}): Promise<ResultadoRevisao> {
  return withOrganization(opcoes.organizationId, async () => {
    const request = await prisma.propertyValidationRequest.findFirst({
      where: { id: opcoes.requestId, organizationId: opcoes.organizationId },
    });
    if (!request) return { ok: false, erro: "Solicitação não encontrada." };
    if (request.status !== "AGUARDANDO_ANALISE") {
      return {
        ok: false,
        erro: "Esta solicitação não está mais aguardando análise (já foi concluída ou cancelada).",
      };
    }

    const imovel = await prisma.property.findFirst({
      where: { id: request.propertyId, organizationId: opcoes.organizationId },
      select: {
        id: true,
        archivedAt: true,
        price: true,
        rentPrice: true,
        condoFee: true,
        propertyTax: true,
        totalArea: true,
        privateArea: true,
        bedrooms: true,
        suites: true,
        bathrooms: true,
        parkingSpots: true,
        status: true,
      },
    });
    if (!imovel) return { ok: false, erro: "Imóvel não encontrado." };
    if (imovel.archivedAt) {
      return {
        ok: false,
        erro: "Este imóvel foi arquivado desde a solicitação. Cancele-a em vez de revisá-la.",
      };
    }

    if (opcoes.acao.tipo === "rejeitar") {
      await prisma.$transaction(async (tx) => {
        await tx.propertyValidationRequest.updateMany({
          where: { id: request.id, organizationId: opcoes.organizationId },
          data: {
            status: "REJEITADO",
            justificativaRejeicao: opcoes.acao.tipo === "rejeitar" ? opcoes.acao.justificativa : null,
            reviewedAt: new Date(),
            reviewedByMemberId: opcoes.actorMemberId,
          },
        });
        await logActivity(
          {
            organizationId: opcoes.organizationId,
            userId: opcoes.actorUserId,
            entity: "PropertyValidationRequest",
            entityId: request.id,
            action: "rejeitado",
            payload: { propertyId: request.propertyId },
          },
          tx
        );
      });
      return { ok: true, aplicado: false };
    }

    if (opcoes.acao.tipo === "confirmar_sem_alteracao") {
      if (request.decisao !== "CONFIRMA_TUDO") {
        return {
          ok: false,
          erro: "Esta solicitação propôs uma mudança — use aprovar ou rejeitar, não confirmar sem alteração.",
        };
      }
      await prisma.$transaction(async (tx) => {
        await tx.propertyValidationRequest.updateMany({
          where: { id: request.id, organizationId: opcoes.organizationId },
          data: { status: "CONFIRMADO", reviewedAt: new Date(), reviewedByMemberId: opcoes.actorMemberId },
        });
        await logActivity(
          {
            organizationId: opcoes.organizationId,
            userId: opcoes.actorUserId,
            entity: "PropertyValidationRequest",
            entityId: request.id,
            action: "confirmado_sem_alteracao",
            payload: { propertyId: request.propertyId },
          },
          tx
        );
      });
      return { ok: true, aplicado: false };
    }

    // Daqui pra baixo: aprovar_tudo ou aprovar_parcial.
    const snapshot = request.snapshotDados as Record<string, unknown>;

    // Decisão de STATUS (vendido/alugado/indisponível/remover anúncio):
    // não há "campo" para comparar, então não há conflito possível
    // nesse ramo — o estado anterior já foi consumido no momento do
    // snapshot (o status em si).
    if (request.decisao && request.decisao in STATUS_POR_DECISAO) {
      const novoStatus = STATUS_POR_DECISAO[request.decisao]!;
      await prisma.$transaction(async (tx) => {
        const antes = { status: imovel.status };
        await tx.property.updateMany({
          where: { id: imovel.id, organizationId: opcoes.organizationId },
          data: { status: novoStatus as Prisma.PropertyUpdateInput["status"] },
        });
        await tx.propertyValidationRequest.updateMany({
          where: { id: request.id, organizationId: opcoes.organizationId },
          data: { status: "ATUALIZADO", reviewedAt: new Date(), reviewedByMemberId: opcoes.actorMemberId },
        });
        await logActivity(
          {
            organizationId: opcoes.organizationId,
            userId: opcoes.actorUserId,
            entity: "Property",
            entityId: imovel.id,
            action: "validacao_aprovada_status",
            payload: diffAuditavel(antes, { status: novoStatus }, ["status"]),
          },
          tx
        );
      });
      return { ok: true, aplicado: true };
    }

    if (request.decisao === "REMOVER_ANUNCIO") {
      await prisma.$transaction(async (tx) => {
        await tx.property.updateMany({
          where: { id: imovel.id, organizationId: opcoes.organizationId },
          data: { archivedAt: new Date(), archivedByMemberId: opcoes.actorMemberId },
        });
        await tx.propertyValidationRequest.updateMany({
          where: { id: request.id, organizationId: opcoes.organizationId },
          data: { status: "ATUALIZADO", reviewedAt: new Date(), reviewedByMemberId: opcoes.actorMemberId },
        });
        await logActivity(
          {
            organizationId: opcoes.organizationId,
            userId: opcoes.actorUserId,
            entity: "Property",
            entityId: imovel.id,
            action: "validacao_aprovada_remocao",
            payload: { propertyId: imovel.id },
          },
          tx
        );
      });
      return { ok: true, aplicado: true };
    }

    if (request.decisao !== "PROPOE_ALTERACAO") {
      return { ok: false, erro: "Esta solicitação não tem uma proposta de alteração para aprovar." };
    }

    const propostas = (request.alteracoesPropostas ?? {}) as Record<string, unknown>;
    const camposPedidos =
      opcoes.acao.tipo === "aprovar_parcial"
        ? opcoes.acao.campos.filter((c) => c in propostas)
        : Object.keys(propostas);
    const camposValidos = camposPedidos.filter(ehCampoAplicavel);

    if (camposValidos.length === 0) {
      return { ok: false, erro: "Nenhum campo válido foi selecionado para aprovação." };
    }

    const conflitos = detectarConflitos(snapshot, imovel as Record<string, unknown>, camposValidos);
    if (conflitos.length > 0) {
      return {
        ok: false,
        erro:
          "O imóvel foi alterado manualmente desde esta solicitação. Revise os valores atuais antes de aprovar.",
        conflitos,
      };
    }

    const dadosParaAtualizar: Record<string, number> = {};
    for (const campo of camposValidos) {
      const valor = propostas[campo];
      if (typeof valor === "number") dadosParaAtualizar[campo] = valor;
    }

    await prisma.$transaction(async (tx) => {
      const antes: Record<string, unknown> = {};
      for (const campo of camposValidos) antes[campo] = imovel[campo as CampoAplicavel];

      const imovelAtualizado = await tx.property.update({
        where: { id: imovel.id, organizationId: opcoes.organizationId },
        data: dadosParaAtualizar,
        select: Object.fromEntries(camposValidos.map((c) => [c, true])),
      });

      // Aprovação PARCIAL permanece ATUALIZADO (há mudança real), mesmo
      // cobrindo só parte do que foi proposto — os campos não escolhidos
      // simplesmente não entram em `dadosParaAtualizar` e continuam como
      // estavam. Não existe um terceiro estado "parcialmente atualizado"
      // no enum: o fato de quais campos passaram está no próprio log.
      await tx.propertyValidationRequest.updateMany({
        where: { id: request.id, organizationId: opcoes.organizationId },
        data: { status: "ATUALIZADO", reviewedAt: new Date(), reviewedByMemberId: opcoes.actorMemberId },
      });

      await logActivity(
        {
          organizationId: opcoes.organizationId,
          userId: opcoes.actorUserId,
          entity: "Property",
          entityId: imovel.id,
          action: "validacao_aprovada_campos",
          payload: diffAuditavel(antes, imovelAtualizado as Record<string, unknown>, camposValidos),
        },
        tx
      );
    });

    return { ok: true, aplicado: true };
  });
}
