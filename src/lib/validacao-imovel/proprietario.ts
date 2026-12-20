import { prisma } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { logActivity } from "@/lib/activity-log";
import { STATUS_IMPEDEM_NOVO_ENVIO } from "@/lib/validacao-imovel/elegibilidade";

// =======================================================================
// Vinculação de proprietário ao imóvel (Fase 145.1)
// =======================================================================
// Bloqueador real encontrado na homologação em produção da Fase 145:
// Property.ownerId existe no schema desde o início, mas NENHUMA tela do
// produto jamais escreveu nele — só o seed de testes e2e. Sem uma forma
// de dizer "este imóvel pertence a esta pessoa", "Solicitar validação ao
// proprietário" não podia ser usado por nenhum cliente real.
//
// Reaproveita Person (role "OWNER" já existe no enum PersonRole e já é
// selecionável em CriarClienteForm — "Proprietário" — desde antes desta
// fase; a vinculação aqui NÃO exige esse papel, de propósito: um Person
// pode ser dono de um imóvel sem ostentar o rótulo, e vice-versa, mesma
// razão pela qual CLIENT/OWNER convivem sem exclusão mútua em
// PersonRole[]). Nenhum cadastro paralelo de proprietários.

export type ResultadoVinculoProprietario =
  | { ok: true; solicitacoesCanceladas: number }
  | { ok: false; erro: string };

/**
 * Vincula (ou TROCA) o proprietário de um imóvel. `personId` precisa
 * pertencer à MESMA organização do imóvel — checado explicitamente,
 * nunca confiado ao formulário (um id de outra organização, inventado ou
 * copiado, nunca casa com o `where` abaixo e vira erro genérico, nunca
 * "essa pessoa não existe nesta organização", que confirmaria a
 * existência do id a quem está testando IDs).
 */
export async function vincularProprietarioImovel(opcoes: {
  organizationId: string;
  propertyId: string;
  personId: string;
  actorUserId: string;
}): Promise<ResultadoVinculoProprietario> {
  return withOrganization(opcoes.organizationId, async () => {
    const [imovel, pessoa] = await Promise.all([
      prisma.property.findFirst({
        where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
        select: { id: true, ownerId: true },
      }),
      prisma.person.findFirst({
        where: { id: opcoes.personId, organizationId: opcoes.organizationId },
        select: { id: true, archivedAt: true },
      }),
    ]);
    if (!imovel) return { ok: false, erro: "Imóvel não encontrado." };
    if (!pessoa) return { ok: false, erro: "Pessoa não encontrada nesta organização." };
    if (pessoa.archivedAt) {
      return {
        ok: false,
        erro: "Esta pessoa está arquivada. Restaure o cadastro antes de vinculá-la como proprietária.",
      };
    }

    const ownerIdAnterior = imovel.ownerId;
    const trocouDeDono = ownerIdAnterior !== null && ownerIdAnterior !== opcoes.personId;

    const solicitacoesCanceladas = await prisma.$transaction(async (tx) => {
      let canceladas = 0;
      // O proprietário ANTERIOR não pode continuar com acesso a uma
      // solicitação em aberto sobre ESTE imóvel depois que o vínculo
      // muda — ver responderValidacaoProprietario (resposta.ts), que só
      // aceita requestId com status AGUARDANDO_PROPRIETARIO: cancelar
      // aqui já fecha essa porta sozinho, sem precisar "revogar" nada no
      // token (o token é por LOTE — gerarenciar outros imóveis do mesmo
      // antigo proprietário, se houver, continuam válidos).
      if (trocouDeDono) {
        const resultado = await tx.propertyValidationRequest.updateMany({
          where: {
            organizationId: opcoes.organizationId,
            propertyId: opcoes.propertyId,
            status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] },
          },
          data: { status: "CANCELADO", reviewedAt: new Date() },
        });
        canceladas = resultado.count;
      }

      await tx.property.updateMany({
        where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
        data: { ownerId: opcoes.personId },
      });

      await logActivity(
        {
          organizationId: opcoes.organizationId,
          userId: opcoes.actorUserId,
          entity: "Property",
          entityId: opcoes.propertyId,
          action: ownerIdAnterior ? "proprietario_alterado" : "proprietario_vinculado",
          payload: {
            ownerIdAntes: ownerIdAnterior,
            ownerIdDepois: opcoes.personId,
            ...(canceladas > 0 ? { solicitacoesCanceladas: canceladas } : {}),
          },
        },
        tx
      );

      return canceladas;
    });

    return { ok: true, solicitacoesCanceladas };
  });
}

/** Remove o vínculo (ownerId = null). Não exclui o cadastro da pessoa. */
export async function desvincularProprietarioImovel(opcoes: {
  organizationId: string;
  propertyId: string;
  actorUserId: string;
}): Promise<ResultadoVinculoProprietario> {
  return withOrganization(opcoes.organizationId, async () => {
    const imovel = await prisma.property.findFirst({
      where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
      select: { id: true, ownerId: true },
    });
    if (!imovel) return { ok: false, erro: "Imóvel não encontrado." };
    if (!imovel.ownerId) return { ok: false, erro: "Este imóvel não tem proprietário vinculado." };

    const ownerIdAnterior = imovel.ownerId;

    const solicitacoesCanceladas = await prisma.$transaction(async (tx) => {
      const resultado = await tx.propertyValidationRequest.updateMany({
        where: {
          organizationId: opcoes.organizationId,
          propertyId: opcoes.propertyId,
          status: { in: [...STATUS_IMPEDEM_NOVO_ENVIO] },
        },
        data: { status: "CANCELADO", reviewedAt: new Date() },
      });

      await tx.property.updateMany({
        where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
        data: { ownerId: null },
      });

      await logActivity(
        {
          organizationId: opcoes.organizationId,
          userId: opcoes.actorUserId,
          entity: "Property",
          entityId: opcoes.propertyId,
          action: "proprietario_desvinculado",
          payload: {
            ownerIdAntes: ownerIdAnterior,
            ownerIdDepois: null,
            ...(resultado.count > 0 ? { solicitacoesCanceladas: resultado.count } : {}),
          },
        },
        tx
      );

      return resultado.count;
    });

    return { ok: true, solicitacoesCanceladas };
  });
}
