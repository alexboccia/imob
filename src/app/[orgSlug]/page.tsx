import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { HeroHome } from "@/components/HeroHome";
import { PainelBuscaHome } from "@/components/PainelBuscaHome";
import { SecaoImoveis } from "@/components/SecaoImoveis";
import { FaixaConfianca } from "@/components/FaixaConfianca";
import { SecaoCaptacao } from "@/components/SecaoCaptacao";
import { paraImovelCard } from "@/lib/imovel-card";
import { MAX_DESTAQUES_HOME } from "@/lib/vitrine-home";
import { buscarDadosFiltros } from "@/lib/filtros-imoveis-data";
import { getOrganizationBySlug } from "@/lib/tenant";
import { resolverBasePath } from "@/lib/site-url";
import { withOrganization } from "@/lib/tenant-context";
import { buscarHostnameCustomAtivo } from "@/lib/platform/organization-domain";
import { buscarConfiguracaoContato } from "@/lib/configuracao-contato";
import { buscarBranding } from "@/lib/branding";
import { IMAGEM_HERO_PADRAO } from "@/lib/site-config";
import { TITULO_SECAO, SECAO_DESTAQUES_TITULO } from "@/lib/site-typography";
import { buscarConfiguracaoExploracaoImoveis, buscarSecoesExploracao } from "@/lib/exploracao-imoveis";
import { ExploracaoImoveis } from "@/components/ExploracaoImoveis";
import { visibilidadePublica } from "@/lib/visibilidade-imovel";
import type { Prisma } from "@/generated/prisma/client";

// Sem force-dynamic (removido do layout): as listas de imóveis desta
// página (slideshow/lançamentos/destaques/oportunidades) não têm tag de
// invalidação própria (só configurações e facetas têm, ver
// cache-tags.ts) — um revalidate curto garante que a home nunca fique
// mais que 1 minuto desatualizada em vez de ficar presa ao HTML gerado
// no último build.
export const revalidate = 60;

// Canonical: se a Organization tem um domínio customizado ACTIVE, o
// canonical passa a ser a URL ABSOLUTA sob esse domínio (nunca com o
// slug — o proxy já esconde isso, ver src/proxy.ts) — um `metadata`
// field com URL absoluta ignora `metadataBase` (comportamento oficial do
// Next, ver node_modules/next/dist/docs/.../generate-metadata.md), então
// isso nunca precisa tocar o metadataBase global do layout raiz.
// Comportamento ORIGINAL preservado 1:1 quando não há domínio customizado
// ACTIVE: relativo (resolvido contra metadataBase) — org padrão aponta
// pra URL sem prefixo, demais orgs pra versão prefixada, evitando
// conteúdo duplicado indexável entre as duas formas de acessar a mesma
// organização. Ver plano, decisão #4, e relatório da Fase P.10 (correção
// AU).
export async function generateMetadata({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}): Promise<Metadata> {
  const { orgSlug } = await params;
  const organization = await getOrganizationBySlug(orgSlug);
  if (!organization) return {};

  const hostnameCustom = await buscarHostnameCustomAtivo(organization.id);
  const canonical = hostnameCustom ? `https://${hostnameCustom}/` : resolverBasePath(orgSlug) || "/";
  return { alternates: { canonical } };
}

function buscarImoveis(
  organizationId: string,
  where: Prisma.PropertyWhereInput,
  take: number,
  orderBy: Prisma.PropertyOrderByWithRelationInput = { publishedAt: "desc" }
) {
  return prisma.property.findMany({
    where: { ...where, organizationId },
    orderBy,
    take,
    include: {
      media: {
        where: { type: "PHOTO" },
        orderBy: [{ isCover: "desc" }, { order: "asc" }],
        take: 5,
      },
    },
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ orgSlug: string }>;
}) {
  const { orgSlug } = await params;
  const organization = await getOrganizationBySlug(orgSlug);
  if (!organization) notFound();
  const organizationId = organization.id;
  const basePath = resolverBasePath(orgSlug);

  // VITRINE EDITORIAL — uma consulta só, no lugar das três seções
  // anteriores (Lançamentos, Destaques, Oportunidades), que eram
  // recortes automáticos por rótulo comercial ordenados por data.
  //
  // Aqui não há heurística: são os imóveis que a imobiliária escolheu,
  // na ordem que ela definiu. O filtro combina tenant + seleção +
  // elegibilidade pública, ordena pela posição e limita no BANCO — nunca
  // busca tudo para cortar em JavaScript. As fotos vêm no mesmo include
  // de sempre, então a seção não acrescenta uma cadeia de consultas por
  // card.
  const [destaques, dadosFiltros, config, branding, configuracaoExploracao] =
    await withOrganization(organizationId, () =>
      Promise.all([
        buscarImoveis(
          organizationId,
          { homeHighlightPosition: { not: null }, ...visibilidadePublica(organizationId) },
          MAX_DESTAQUES_HOME,
          { homeHighlightPosition: "asc" }
        ),
        buscarDadosFiltros(organizationId),
        buscarConfiguracaoContato(organizationId),
        buscarBranding(organizationId),
        buscarConfiguracaoExploracaoImoveis(organizationId),
      ])
    );

  // Fase 146 — só consulta as categorias quando a organização de fato as
  // habilitou: uma organização que nunca ligou "Exploração de imóveis"
  // não paga as 1-4 consultas agregadas a cada carregamento da Home.
  const secoesExploracao =
    configuracaoExploracao.ativo && configuracaoExploracao.categorias.length > 0
      ? await withOrganization(organizationId, () =>
          buscarSecoesExploracao(organizationId, configuracaoExploracao.categorias)
        )
      : [];

  // Mesmo nome público que o header/footer e o <title> já usam (ver
  // [orgSlug]/layout.tsx): displayName quando configurado, senão o nome
  // da Organization, que nunca falta. Nenhuma imobiliária é citada em
  // código — o texto dos blocos comerciais é montado a partir daqui.
  const nomePublico = branding.displayName ?? organization.name;

  // Sem NENHUM destaque elegível, a seção simplesmente não existe — e a
  // Home cai no bloco geral que já existia. Nada é preenchido
  // automaticamente com imóveis aleatórios para "encher" a vitrine:
  // vitrine é escolha, e escolha vazia é escolha.
  const temVitrine = destaques.length > 0;

  const geral = temVitrine
    ? []
    : await withOrganization(organizationId, () =>
        buscarImoveis(organizationId, visibilidadePublica(organizationId), 6)
      );

  // Imagem configurável por organização (Configurações → Identidade
  // visual → Imagem principal da Home) — cai no asset fixo de marca
  // (IMAGEM_HERO_PADRAO) quando a organização nunca customizou ou clicou
  // em "Restaurar imagem padrão". HeroHome também trata null (caindo num
  // gradiente neutro), mas na prática isso nunca acontece aqui: sempre
  // temos pelo menos o fallback estático.
  const imagemHero = config.heroImage ?? IMAGEM_HERO_PADRAO;

  return (
    // flex h-full: deixa a última seção (SecaoCaptacao, flex-1) absorver o
    // espaço sobrando quando o conteúdo é mais curto que a viewport — sem
    // isto, o <main className="flex-1"> do layout cresce mas o conteúdo
    // dentro dele fica preso ao topo, abrindo uma faixa branca antes do
    // rodapé.
    <div className="flex h-full flex-col">
      <HeroHome imagemUrl={imagemHero}>
        <PainelBuscaHome
          tipos={dadosFiltros.tipos}
          cidades={dadosFiltros.cidades}
          bairros={dadosFiltros.bairros}
          basePath={basePath}
        />
      </HeroHome>

      <FaixaConfianca />

      <SecaoImoveis
        titulo={SECAO_DESTAQUES_TITULO}
        imoveis={destaques.map(paraImovelCard)}
        // "Ver todos" leva à listagem completa desta organização, com o
        // basePath multi-tenant já resolvido — nunca um slug fixo.
        verTudoHref={`${basePath}/imoveis`}
        verTudoRotulo="Ver todos"
        colunas={4}
        basePath={basePath}
        orgSlugFavorito={orgSlug}
      />

      {temVitrine ? null : geral.length === 0 ? (
        <section className="mx-auto max-w-6xl px-4 py-12">
          <h2 className={`${TITULO_SECAO} mb-6`}>Imóveis disponíveis</h2>
          <p className="text-gray-500">
            Nenhum imóvel publicado ainda. Assim que forem cadastrados no
            painel administrativo, eles aparecerão aqui.
          </p>
        </section>
      ) : (
        <SecaoImoveis
          titulo="Imóveis disponíveis"
          imoveis={geral.map(paraImovelCard)}
          verTudoHref={`${basePath}/imoveis`}
          basePath={basePath}
          orgSlugFavorito={orgSlug}
        />
      )}

      <ExploracaoImoveis secoes={secoesExploracao} basePath={basePath} />

      <SecaoCaptacao
        basePath={basePath}
        nome={nomePublico}
        whatsapp={config.whatsapp}
      />
    </div>
  );
}
