import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { requireOrganizationId } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { temPapel, PAPEIS_GESTAO_CATALOGOS } from "@/lib/authorization";
import { papelAtual } from "@/lib/papel-atual";
import { decimalParaValor } from "@/lib/valor-fechamento";
import { formatarCodigoImovel } from "@/lib/format";
import { RevisaoValidacaoImovel } from "@/components/validacao-imovel/RevisaoValidacaoImovel";

export default async function RevisarValidacaoPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const organizationId = await requireOrganizationId();

  if (!temPapel(await papelAtual(), PAPEIS_GESTAO_CATALOGOS)) {
    return (
      <div className="max-w-lg">
        <h1 className="min-w-0 break-words text-2xl font-semibold">Revisar validação</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Apenas gestores podem revisar as respostas dos proprietários.
        </p>
      </div>
    );
  }

  const request = await withOrganization(organizationId, () =>
    prisma.propertyValidationRequest.findFirst({
      where: { id, organizationId },
      select: {
        id: true,
        status: true,
        decisao: true,
        snapshotDados: true,
        alteracoesPropostas: true,
        justificativaRejeicao: true,
        respondedAt: true,
        reviewedAt: true,
        createdAt: true,
        property: {
          select: {
            id: true,
            code: true,
            title: true,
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
        },
        batch: { select: { owner: { select: { name: true, email: true } } } },
        responsibleMember: { select: { user: { select: { name: true } } } },
      },
    })
  );
  if (!request) notFound();

  const atual = {
    price: decimalParaValor(request.property.price),
    rentPrice: decimalParaValor(request.property.rentPrice),
    condoFee: decimalParaValor(request.property.condoFee),
    propertyTax: decimalParaValor(request.property.propertyTax),
    totalArea: request.property.totalArea,
    privateArea: request.property.privateArea,
    bedrooms: request.property.bedrooms,
    suites: request.property.suites,
    bathrooms: request.property.bathrooms,
    parkingSpots: request.property.parkingSpots,
  };

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="min-w-0 break-words text-2xl font-semibold">
          {formatarCodigoImovel(request.property.code)} — {request.property.title}
        </h1>
        <p className="text-sm text-muted-foreground">
          Proprietário: {request.batch.owner.name}
          {request.responsibleMember && ` · Responsável: ${request.responsibleMember.user.name}`}
        </p>
      </div>

      <RevisaoValidacaoImovel
        requestId={request.id}
        status={request.status}
        decisao={request.decisao}
        atual={atual}
        propostas={(request.alteracoesPropostas ?? null) as Record<string, unknown> | null}
        justificativaRejeicao={request.justificativaRejeicao}
        imovelArquivado={Boolean(request.property.archivedAt)}
      />
    </div>
  );
}
