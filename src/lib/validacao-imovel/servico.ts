import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { logActivity } from "@/lib/activity-log";
import {
  gerarTokenValidacao,
  hashTokenValidacao,
  expiracaoValidacao,
  urlPublicaValidacaoImovel,
} from "@/lib/validacao-imovel/token";
import { enviarEmailValidacaoImovel } from "@/lib/email";
import { STATUS_IMPEDEM_NOVO_ENVIO } from "@/lib/validacao-imovel/elegibilidade";

// =======================================================================
// Solicitação MANUAL de validação (Fase 145-B)
// =======================================================================
// A automação periódica (Fase 145-D) fica para uma fase seguinte — ver
// RELATORIO.md. Esta é a via manual: "Solicitar validação ao
// proprietário" na ficha do imóvel.

// Campos do imóvel capturados NO MOMENTO da solicitação — o que a tela
// de aprovação compara contra a proposta do proprietário, e contra o
// estado ATUAL do imóvel (para detectar conflito de edição concorrente).
// Nunca o objeto Property inteiro: campos internos (comissão, histórico,
// ids de outras tabelas) não têm função nenhuma aqui.
const CAMPOS_SNAPSHOT = [
  "title",
  "purpose",
  "status",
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
  "propertyFeatures",
] as const;

function montarSnapshot(imovel: Record<string, unknown>): Prisma.InputJsonValue {
  const snapshot: Record<string, Prisma.InputJsonValue | null> = {};
  for (const campo of CAMPOS_SNAPSHOT) {
    const valor = imovel[campo];
    // Decimal do Prisma não serializa como número em JSON.stringify
    // (viraria objeto) — a mesma razão de diffAuditavel normalizar antes
    // de comparar. Aqui normalizamos antes de persistir no Json.
    snapshot[campo] =
      valor && typeof valor === "object" && "toNumber" in (valor as object)
        ? (valor as { toNumber(): number }).toNumber()
        : (valor as Prisma.InputJsonValue | null);
  }
  return snapshot as Prisma.InputJsonValue;
}

export type ResultadoSolicitacaoValidacao =
  | { ok: true; batchId: string; imoveisIncluidos: number }
  | { ok: false; erro: string };

/**
 * Cria um lote de validação para o proprietário de `propertyId`,
 * agrupando também quaisquer OUTROS imóveis do MESMO proprietário que
 * não tenham uma solicitação em aberto — mesmo e-mail, uma linha por
 * imóvel (ver o comentário do schema em PropertyValidationBatch).
 *
 * Protegido contra duplicidade: se o imóvel pedido já tem uma
 * solicitação em curso (qualquer status de STATUS_IMPEDEM_NOVO_ENVIO),
 * recusa — não cria um segundo link ativo para o mesmo imóvel.
 */
export async function solicitarValidacaoManual(opcoes: {
  organizationId: string;
  propertyId: string;
  actorUserId: string;
}): Promise<ResultadoSolicitacaoValidacao> {
  return withOrganization(opcoes.organizationId, async () => {
    const organization = await prisma.organization.findUniqueOrThrow({
      where: { id: opcoes.organizationId },
      select: { slug: true },
    });

    const imovel = await prisma.property.findFirst({
      where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
      select: {
        id: true,
        title: true,
        purpose: true,
        status: true,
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
        propertyFeatures: true,
        archivedAt: true,
        ownerId: true,
        responsibleMemberId: true,
      },
    });
    if (!imovel) return { ok: false, erro: "Imóvel não encontrado." };
    if (imovel.archivedAt) {
      return { ok: false, erro: "Este imóvel está arquivado e não pode ser enviado para validação." };
    }
    if (!imovel.ownerId) {
      return {
        ok: false,
        erro: "Este imóvel não tem um proprietário vinculado. Cadastre o proprietário antes de solicitar a validação.",
      };
    }

    const proprietario = await prisma.person.findFirst({
      where: { id: imovel.ownerId, organizationId: opcoes.organizationId },
      select: { id: true, name: true, email: true },
    });
    if (!proprietario) return { ok: false, erro: "Proprietário não encontrado." };
    if (!proprietario.email) {
      return {
        ok: false,
        erro:
          "O proprietário deste imóvel não tem e-mail cadastrado. Cadastre um e-mail válido antes de solicitar a validação.",
      };
    }

    const solicitacaoAberta = await prisma.propertyValidationRequest.findFirst({
      where: {
        organizationId: opcoes.organizationId,
        propertyId: imovel.id,
        status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] },
      },
      select: { id: true },
    });
    if (solicitacaoAberta) {
      return {
        ok: false,
        erro: "Já existe uma solicitação de validação em aberto para este imóvel.",
      };
    }

    // Outros imóveis do MESMO proprietário, elegíveis a entrar no MESMO
    // e-mail: mesma organização, não arquivados, sem solicitação em
    // aberto. O imóvel pedido explicitamente entra sempre, mesmo que
    // por acaso não batesse algum destes critérios (ele já foi validado
    // acima individualmente).
    const outrosImoveis = await prisma.property.findMany({
      where: {
        organizationId: opcoes.organizationId,
        ownerId: imovel.ownerId,
        id: { not: imovel.id },
        archivedAt: null,
        validationRequests: {
          none: { status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] } },
        },
      },
      select: {
        id: true,
        title: true,
        purpose: true,
        status: true,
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
        propertyFeatures: true,
        responsibleMemberId: true,
      },
    });

    const todosOsImoveis = [imovel, ...outrosImoveis];

    const token = gerarTokenValidacao();
    const resultado = await prisma.$transaction(async (tx) => {
      const batch = await tx.propertyValidationBatch.create({
        data: {
          organizationId: opcoes.organizationId,
          ownerId: proprietario.id,
          origin: "MANUAL",
          tokenHash: hashTokenValidacao(token),
          expiresAt: expiracaoValidacao(),
        },
      });

      await tx.propertyValidationRequest.createMany({
        data: todosOsImoveis.map((item) => ({
          organizationId: opcoes.organizationId,
          batchId: batch.id,
          propertyId: item.id,
          responsibleMemberId: item.responsibleMemberId,
          status: "AGUARDANDO_ENVIO",
          snapshotDados: montarSnapshot(item),
        })),
      });

      await logActivity(
        {
          organizationId: opcoes.organizationId,
          userId: opcoes.actorUserId,
          entity: "PropertyValidationBatch",
          entityId: batch.id,
          action: "solicitado_manual",
          payload: { propertyId: imovel.id, totalImoveis: todosOsImoveis.length },
        },
        tx
      );

      return batch;
    });

    const link = await urlPublicaValidacaoImovel({
      organizationId: opcoes.organizationId,
      orgSlug: organization.slug,
      token,
    });
    const envio = await enviarEmailValidacaoImovel({
      organizationId: opcoes.organizationId,
      para: proprietario.email,
      nomeProprietario: proprietario.name,
      quantidadeImoveis: todosOsImoveis.length,
      link,
    });

    if (envio.enviado) {
      await prisma.propertyValidationBatch.updateMany({
        where: { id: resultado.id, organizationId: opcoes.organizationId },
        data: { sentAt: new Date() },
      });
      await prisma.propertyValidationRequest.updateMany({
        where: { organizationId: opcoes.organizationId, batchId: resultado.id },
        data: { status: "AGUARDANDO_PROPRIETARIO" },
      });
    } else {
      await prisma.propertyValidationRequest.updateMany({
        where: { organizationId: opcoes.organizationId, batchId: resultado.id },
        data: { status: "FALHA_ENVIO" },
      });
    }

    return { ok: true, batchId: resultado.id, imoveisIncluidos: todosOsImoveis.length };
  });
}
