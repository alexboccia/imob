import type { Metadata } from "next";
import { getOrganizationBySlug } from "@/lib/tenant";
import { withOrganization } from "@/lib/tenant-context";
import { prisma } from "@/lib/prisma";
import { verificarTokenValidacao } from "@/lib/validacao-imovel/token";
import { ValidacaoImovelForm } from "@/components/validacao-imovel/ValidacaoImovelForm";

// Fase 145-B — página PÚBLICA (sem conta) onde o proprietário confirma
// ou propõe alterações nos imóveis que possui. Mora em `[orgSlug]/...`
// DE PROPÓSITO (não como rota solta na raiz, ao estilo de /cadastro/
// [token]): é o que faz o link funcionar tanto no domínio próprio da
// imobiliária (o Proxy reescreve `/validar-imovel/x` para
// `/{slug}/validar-imovel/x` em runtime) quanto no subdomínio
// compartilhado (o rewrite de build-time em next.config.ts, gerado por
// src/lib/rotas-publicas.ts, já descobre esta pasta automaticamente por
// ela ter um page.tsx — nenhum registro manual foi necessário). Ver
// RELATORIO.md, seção "Preservação de domínios personalizados".
//
// Página pessoal e sensível: noindex, nofollow, sem cache — mesma
// convenção de /[orgSlug]/favoritos, mais estrita (follow:false aqui,
// porque esta página não tem links que valham a pena um crawler seguir,
// diferente de favoritos).
export async function generateMetadata(): Promise<Metadata> {
  return {
    title: "Confirme as informações dos seus imóveis",
    robots: { index: false, follow: false },
  };
}

type Props = {
  params: Promise<{ orgSlug: string; token: string }>;
};

export const dynamic = "force-dynamic";

export default async function ValidarImovelPage({ params }: Props) {
  const { orgSlug, token } = await params;
  const organization = await getOrganizationBySlug(orgSlug);

  // GENÉRICO sempre que não dá pra prosseguir — nunca distingue
  // "organização não existe" de "token inválido/expirado/usado" de
  // "token é de outra organização": qualquer uma dessas distinções
  // ajudaria um atacante a aprender alguma coisa sobre um link que não é
  // dele.
  if (!organization || !organization.active) {
    return <LinkInvalido />;
  }

  const verificacao = await verificarTokenValidacao(token);
  if (!verificacao.valido || verificacao.organizationId !== organization.id) {
    return <LinkInvalido />;
  }

  const { solicitacoes, nomeProprietario } = await withOrganization(organization.id, async () => {
    const solicitacoes = await prisma.propertyValidationRequest.findMany({
      where: {
        organizationId: organization.id,
        batchId: verificacao.batchId,
        status: "AGUARDANDO_PROPRIETARIO",
      },
      select: {
        id: true,
        propertyId: true,
        snapshotDados: true,
        property: { select: { code: true, neighborhood: true, city: true } },
      },
      orderBy: { createdAt: "asc" },
    });
    const owner = await prisma.person.findFirst({
      where: { id: verificacao.ownerId, organizationId: organization.id },
      select: { name: true },
    });
    return { solicitacoes, nomeProprietario: owner?.name ?? "" };
  });

  if (solicitacoes.length === 0) {
    // Token ainda válido/não consumido, mas nada mais para responder
    // (ex.: já respondeu em outra aba e a atualização de status correu
    // antes de o usedAt ser gravado — janela pequena, mas possível).
    return <LinkInvalido mensagem="Não há mais nenhuma informação pendente de confirmação neste link." />;
  }

  return (
    <div className="mx-auto max-w-2xl px-4 py-10">
      <h1 className="text-xl font-semibold text-slate-900">Confirme as informações dos seus imóveis</h1>
      {nomeProprietario && (
        <p className="mt-1 text-sm text-slate-600">Olá, {nomeProprietario}.</p>
      )}
      <p className="mt-1 text-sm text-slate-600">
        Revise cada imóvel abaixo. Você pode confirmar que está tudo certo ou propor uma
        alteração — nossa equipe analisa antes de atualizar qualquer anúncio.
      </p>

      <ValidacaoImovelForm
        organizationId={organization.id}
        token={token}
        imoveis={solicitacoes.map((s) => ({
          requestId: s.id,
          codigo: s.property.code,
          localizacao: `${s.property.neighborhood} — ${s.property.city}`,
          snapshot: s.snapshotDados as Record<string, unknown>,
        }))}
      />
    </div>
  );
}

function LinkInvalido({
  mensagem = "Este link não é mais válido. Ele pode ter expirado, já ter sido usado, ou o endereço pode estar incompleto.",
}: {
  mensagem?: string;
}) {
  return (
    <div className="mx-auto max-w-md px-4 py-16 text-center">
      <h1 className="text-lg font-semibold text-slate-900">Link indisponível</h1>
      <p className="mt-2 text-sm text-slate-600">{mensagem}</p>
      <p className="mt-4 text-sm text-slate-600">
        Se você acredita que isso é um engano, entre em contato com a imobiliária responsável
        pelos seus imóveis.
      </p>
    </div>
  );
}
