import type { Prisma } from "@/generated/prisma/client";

// =======================================================================
// Quem o site público mostra — dois recortes, uma fonte
// =======================================================================
// LISTAGEM (/imoveis, anterior/próximo da ficha): só o que está à venda
// ou para alugar agora.
//
// FICHA (/imoveis/[id], favoritos): tudo que não é rascunho nem inativo.
// Reservado, vendido e alugado continuam com ficha pública — é assim que
// /vendidos e links antigos continuam funcionando.
//
// Fase 147 — ARQUIVAMENTO (Property.archivedAt), em todo tenant, nos
// DOIS recortes. Bug real pré-existente, encontrado durante a Fase 146:
// arquivar um imóvel (`arquivarImovel`, src/app/app/imoveis/actions.ts)
// SÓ grava `archivedAt`/`archivedByMemberId` — nunca muda `status`
// (decisão deliberada da fase de arquivamento original: arquivar é
// ortogonal ao status comercial). Como as duas funções abaixo nunca
// olhavam `archivedAt`, um imóvel arquivado com `status: AVAILABLE`
// continuava aparecendo em TODO o site público (listagem, Home, ficha,
// sitemap, favoritos, comparador, "outras unidades", perfil do
// corretor, sugestões de busca) — o oposto do que "ele saiu das
// listagens" deveria significar. `archivedAt: null` entra nas DUAS
// funções: fecha a lacuna numa fonte só, sem duplicar a regra em cada
// chamador.
// =======================================================================

/** Quem aparece na listagem pública sem filtro. */
export function visibilidadePublica(organizationId: string) {
  return {
    organizationId,
    status: "AVAILABLE",
    archivedAt: null,
  } satisfies Prisma.PropertyWhereInput;
}

export const STATUS_SEM_FICHA_PUBLICA = ["DRAFT", "INACTIVE"] as const;

/**
 * `archivedAt` é passado explicitamente (não lido de um objeto Property
 * inteiro) pra deixar claro, em cada chamada, que o imóvel precisa ter
 * vindo de uma consulta que de fato selecionou esse campo — o que não
 * ficaria evidente se a função só aceitasse `status`.
 */
export function fichaEhPublica(status: string, archivedAt: Date | null): boolean {
  if (archivedAt !== null) return false;
  return !(STATUS_SEM_FICHA_PUBLICA as readonly string[]).includes(status);
}

/** Quem tem ficha pública (a mesma regra de fichaEhPublica, no banco). */
export function filtroFichaPublica(organizationId: string) {
  return {
    organizationId,
    status: { notIn: [...STATUS_SEM_FICHA_PUBLICA] },
    archivedAt: null,
  } satisfies Prisma.PropertyWhereInput;
}
