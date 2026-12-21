// Fase 146 — vocabulário e tipos de "Exploração de imóveis", SEPARADO
// de src/lib/exploracao-imoveis.ts de propósito (mesmo racional de
// validacao-imovel/configuracao.ts vs. servico.ts): este arquivo é
// puro (sem Prisma, sem I/O) e por isso pode ser importado tanto por
// Server Components/actions quanto por Client Components (o formulário
// de configurações e a seção pública da Home) sem arrastar `prisma`
// (que usa `node:module`/driver `pg`) pro bundle do navegador — foi
// exatamente isso que quebrou o build antes desta separação existir.

export const CATEGORIAS_EXPLORACAO_VALIDAS = [
  "bairros",
  "condominios",
  "cidades",
  "tipos",
] as const;
export type CategoriaExploracao = (typeof CATEGORIAS_EXPLORACAO_VALIDAS)[number];

export function categoriaExploracaoValida(valor: unknown): valor is CategoriaExploracao {
  return (
    typeof valor === "string" &&
    (CATEGORIAS_EXPLORACAO_VALIDAS as readonly string[]).includes(valor)
  );
}

// Rótulo único — tela de configurações (abas do admin) e seção pública
// da Home usam exatamente o mesmo texto, nunca duas strings que podem
// divergir.
export const CATEGORIAS_EXPLORACAO_ROTULO: Record<CategoriaExploracao, string> = {
  bairros: "Bairros",
  condominios: "Condomínios",
  cidades: "Cidades",
  tipos: "Tipos de imóvel",
};

// Singular, para o subtítulo dinâmico da seção pública ("por bairro,
// condomínio, cidade ou tipo").
export const CATEGORIAS_EXPLORACAO_ROTULO_SINGULAR: Record<CategoriaExploracao, string> = {
  bairros: "bairro",
  condominios: "condomínio",
  cidades: "cidade",
  tipos: "tipo",
};

// Concordância de gênero do rótulo PLURAL — só "cidades" é feminino
// ("Ver todas as 12 cidades" vs. "Ver todos os 40 bairros").
export const CATEGORIAS_EXPLORACAO_FEMININO: Record<CategoriaExploracao, boolean> = {
  bairros: false,
  condominios: false,
  cidades: true,
  tipos: false,
};

export type ConfiguracaoExploracaoImoveis = {
  ativo: boolean;
  categorias: CategoriaExploracao[];
};

export type ItemExploracao = {
  rotulo: string;
  quantidade: number;
  /** Parâmetros de busca (?bairro=..., nunca a URL inteira — quem monta
      o basePath/domínio é sempre o componente, nunca este módulo). */
  query: Record<string, string>;
};

export type SecaoExploracao = {
  categoria: CategoriaExploracao;
  itens: ItemExploracao[];
};
