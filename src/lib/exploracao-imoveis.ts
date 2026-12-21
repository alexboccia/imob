import { unstable_cache } from "next/cache";
import { prisma } from "@/lib/prisma";
import { tagConfiguracao, tagFacetas } from "@/lib/cache-tags";
import {
  categoriaExploracaoValida,
  type CategoriaExploracao,
  type ConfiguracaoExploracaoImoveis,
  type ItemExploracao,
  type SecaoExploracao,
} from "@/lib/exploracao-imoveis-config";

// NUNCA reexportar daqui: qualquer componente cliente (formulário de
// configurações, seção pública da Home) deve importar constantes e
// tipos DIRETO de exploracao-imoveis-config.ts. Um `export {...} from`
// aqui ainda obrigaria o bundler a resolver ESTE módulo (que importa
// `prisma`, server-only) só pra pegar a binding reexportada — foi
// exatamente isso que quebrou o build antes desta separação existir.

// =======================================================================
// Exploração inteligente de imóveis no site público (Fase 146)
// =======================================================================
// "Elegível pra aparecer aqui" reusa a MESMA regra de visibilidadePublica
// (src/lib/visibilidade-imovel.ts) — organizationId + status AVAILABLE —
// com UM reforço: `archivedAt: null`. Investigação desta fase encontrou
// que `visibilidadePublica` (e, por tabela, a listagem pública e a ficha)
// NUNCA filtram `archivedAt` — arquivar um imóvel só tira as flags
// operacionais (ver comentário de Property.archivedAt no schema), nunca
// `status`, então um imóvel arquivado com status AVAILABLE continua,
// hoje, aparecendo na listagem pública. Bug real, pré-existente, FORA do
// escopo desta fase (mexer em visibilidadePublica mudaria o
// comportamento de toda página pública já publicada, para todas as
// organizações — risco e revisão maiores do que o pedido autoriza aqui).
// Registrado na documentação desta fase e corrigido só NESTE módulo, para
// a contagem/exploração nova nunca contar nem linkar um imóvel
// arquivado, mesmo que a listagem em si ainda o exiba.
const ELEGIVEL_PARA_EXPLORACAO = { status: "AVAILABLE", archivedAt: null } as const;

async function buscarConfiguracaoExploracaoImoveisSemCache(
  organizationId: string
): Promise<ConfiguracaoExploracaoImoveis> {
  const settings = await prisma.organizationSettings.findUnique({
    where: { organizationId },
    select: { exploreImoveisEnabled: true, exploreImoveisCategorias: true },
  });
  return {
    ativo: settings?.exploreImoveisEnabled ?? false,
    categorias: (settings?.exploreImoveisCategorias ?? []).filter(categoriaExploracaoValida),
  };
}

export async function buscarConfiguracaoExploracaoImoveis(
  organizationId: string
): Promise<ConfiguracaoExploracaoImoveis> {
  return unstable_cache(
    buscarConfiguracaoExploracaoImoveisSemCache,
    ["configuracao-exploracao-imoveis", organizationId],
    { tags: [tagConfiguracao(organizationId)] }
  )(organizationId);
}

async function contarBairros(organizationId: string): Promise<ItemExploracao[]> {
  const grupos = await prisma.property.groupBy({
    by: ["neighborhood", "city"],
    where: { organizationId, ...ELEGIVEL_PARA_EXPLORACAO },
    _count: { _all: true },
  });
  return grupos.map((g) => ({
    rotulo: `${g.neighborhood} · ${g.city}`,
    quantidade: g._count._all,
    // Par bairro+cidade sempre JUNTO no filtro: o mesmo nome de bairro
    // pode existir em cidades diferentes do mesmo tenant (ver
    // BairroComCidade em filtros-imoveis-data.ts) — filtrar só por
    // bairro misturaria os dois.
    query: { bairro: g.neighborhood, cidade: g.city },
  }));
}

async function contarCidades(organizationId: string): Promise<ItemExploracao[]> {
  const grupos = await prisma.property.groupBy({
    by: ["city"],
    where: { organizationId, ...ELEGIVEL_PARA_EXPLORACAO },
    _count: { _all: true },
  });
  return grupos.map((g) => ({
    rotulo: g.city,
    quantidade: g._count._all,
    query: { cidade: g.city },
  }));
}

async function contarTipos(organizationId: string): Promise<ItemExploracao[]> {
  const grupos = await prisma.property.groupBy({
    by: ["type"],
    where: { organizationId, ...ELEGIVEL_PARA_EXPLORACAO },
    _count: { _all: true },
  });
  return grupos.map((g) => ({
    rotulo: g.type,
    quantidade: g._count._all,
    query: { tipo: g.type },
  }));
}

async function contarCondominios(organizationId: string): Promise<ItemExploracao[]> {
  const grupos = await prisma.property.groupBy({
    by: ["developmentId"],
    where: { organizationId, developmentId: { not: null }, ...ELEGIVEL_PARA_EXPLORACAO },
    _count: { _all: true },
  });
  if (grupos.length === 0) return [];
  // `developmentId` é a chave do filtro (nunca o nome): dois
  // empreendimentos nunca colidem por nome dentro da mesma organização
  // (Development.@@unique([organizationId, name])), mas usar o id evita
  // qualquer ambiguidade e poupa um segundo parâmetro de contexto.
  const ids = grupos.map((g) => g.developmentId).filter((id): id is string => id !== null);
  const empreendimentos = await prisma.development.findMany({
    where: { organizationId, id: { in: ids } },
    select: { id: true, name: true },
  });
  const nomePorId = new Map(empreendimentos.map((e) => [e.id, e.name]));
  return grupos
    .filter((g) => g.developmentId !== null && nomePorId.has(g.developmentId))
    .map((g) => ({
      rotulo: nomePorId.get(g.developmentId as string) as string,
      quantidade: g._count._all,
      query: { empreendimento: g.developmentId as string },
    }));
}

const BUSCADORES: Record<CategoriaExploracao, (organizationId: string) => Promise<ItemExploracao[]>> = {
  bairros: contarBairros,
  condominios: contarCondominios,
  cidades: contarCidades,
  tipos: contarTipos,
};

function ordenarItens(itens: ItemExploracao[]): ItemExploracao[] {
  return [...itens].sort((a, b) => {
    if (b.quantidade !== a.quantidade) return b.quantidade - a.quantidade;
    return a.rotulo.localeCompare(b.rotulo, "pt-BR");
  });
}

// Exportada (só ela, não o wrapper cacheado abaixo) pra permitir testar a
// query real de tenant isolation/visibilidade pública sem precisar
// mockar unstable_cache (que exige contexto de requisição do Next.js —
// mesmo racional de buscarDadosFiltrosSemCache em filtros-imoveis-data.ts).
export async function buscarSecoesExploracaoSemCache(
  organizationId: string,
  categorias: CategoriaExploracao[]
): Promise<SecaoExploracao[]> {
  const resultados = await Promise.all(
    categorias.map(async (categoria) => ({
      categoria,
      itens: ordenarItens(await BUSCADORES[categoria](organizationId)),
    }))
  );
  // Categoria habilitada mas sem NENHUM imóvel elegível não aparece —
  // item 5 do pedido ("quando nenhuma categoria habilitada possuir
  // resultados, ocultar a seção inteira" é decidido por quem chama,
  // olhando o array devolvido vazio; aqui só se omite a categoria em si
  // vazia dentro do conjunto habilitado).
  return resultados.filter((r) => r.itens.length > 0);
}

/**
 * Pensado para ser chamado só com as categorias JÁ FILTRADAS pela
 * configuração habilitada (ver a seção pública) — nunca varre as 4
 * categorias por padrão, pra não pagar 3 consultas que a organização
 * nem exibiria.
 */
export async function buscarSecoesExploracao(
  organizationId: string,
  categorias: CategoriaExploracao[]
): Promise<SecaoExploracao[]> {
  if (categorias.length === 0) return [];
  // Chave de cache inclui as categorias pedidas (ordenadas, pra
  // "cidades,bairros" e "bairros,cidades" caírem na MESMA entrada) —
  // evita uma entrada por permutação sem precisar calcular as 4 de
  // qualquer forma.
  const chave = [...categorias].sort().join(",");
  return unstable_cache(
    buscarSecoesExploracaoSemCache,
    ["secoes-exploracao-imoveis", organizationId, chave],
    // Mesma tag de buscarDadosFiltros (filtros-imoveis-data.ts): os dois
    // dependem exatamente dos mesmos campos de Property (bairro, cidade,
    // tipo, status) — uma mudança que invalida um sempre deveria
    // invalidar o outro, e já invalida (updateTag(tagFacetas(...)) em
    // imoveis/actions.ts e tipos-imovel/actions.ts).
    { tags: [tagFacetas(organizationId)], revalidate: 300 }
  )(organizationId, categorias);
}
