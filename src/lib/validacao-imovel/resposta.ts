import type { Prisma } from "@/generated/prisma/client";
import { prisma } from "@/lib/prisma";
import { withOrganization } from "@/lib/tenant-context";
import { logActivity } from "@/lib/activity-log";
import { verificarTokenValidacao, consumirTokenValidacao } from "@/lib/validacao-imovel/token";

// =======================================================================
// Resposta do PROPRIETÁRIO (Fase 145-B) — página pública, sem conta.
// =======================================================================
// INVARIANTE DE SEGURANÇA/NEGÓCIO MAIS IMPORTANTE DESTE ARQUIVO: nenhuma
// linha aqui escreve em `Property`. Só `PropertyValidationRequest` muda
// de estado. A aplicação real no cadastro só acontece em
// src/lib/validacao-imovel/aprovacao.ts (Fase 145-C, por um usuário
// autorizado da imobiliária) — ver RELATORIO.md para o que ainda falta.

export const DECISOES_VALIDAS = [
  "CONFIRMA_TUDO",
  "PROPOE_ALTERACAO",
  "VENDIDO",
  "ALUGADO",
  "INDISPONIVEL",
  "REMOVER_ANUNCIO",
] as const;
export type Decisao = (typeof DECISOES_VALIDAS)[number];

export type ItemResposta = {
  requestId: string;
  decisao: Decisao;
  alteracoesPropostas?: Record<string, number | string | null>;
};

export type ResultadoResposta = { ok: true } | { ok: false; erro: string };

const MENSAGEM_INVALIDO =
  "Este link não é mais válido. Ele pode ter expirado, já ter sido usado, ou o endereço pode estar incompleto.";

/**
 * Submete as decisões do proprietário para um lote. `organizationIdEsperado`
 * é o que a PÁGINA resolveu pelo slug da URL — comparado contra o que o
 * TOKEN efetivamente aponta, nunca confiado sozinho: um token válido só
 * de outra organização acessado por um slug errado recebe a MESMA
 * mensagem genérica de inválido (nunca "essa organização não bate", que
 * confirmaria a um atacante que o token em si é real).
 */
export async function responderValidacaoProprietario(opcoes: {
  token: string;
  organizationIdEsperado: string;
  respostas: ItemResposta[];
}): Promise<ResultadoResposta> {
  const verificacao = await verificarTokenValidacao(opcoes.token);
  if (!verificacao.valido || verificacao.organizationId !== opcoes.organizationIdEsperado) {
    return { ok: false, erro: MENSAGEM_INVALIDO };
  }

  if (opcoes.respostas.length === 0) {
    return { ok: false, erro: "Nenhuma resposta foi enviada." };
  }

  return withOrganization(verificacao.organizationId, async () => {
    // As únicas linhas que um token pode afetar são as do PRÓPRIO lote —
    // um requestId de outro lote (inventado ou copiado) nunca casa com
    // este `where`, então nunca é escrito.
    const solicitacoesDoLote = await prisma.propertyValidationRequest.findMany({
      where: {
        organizationId: verificacao.organizationId,
        batchId: verificacao.batchId,
        status: "AGUARDANDO_PROPRIETARIO",
      },
      select: { id: true, propertyId: true },
    });
    const idsValidos = new Set(solicitacoesDoLote.map((s) => s.id));
    const respostasValidas = opcoes.respostas.filter((r) => idsValidos.has(r.requestId));
    if (respostasValidas.length === 0) {
      return { ok: false, erro: MENSAGEM_INVALIDO };
    }

    const resultado = await prisma.$transaction(async (tx) => {
      // CONSUMO ATÔMICO primeiro: se outra aba/requisição já consumiu
      // este mesmo token (resposta duplicada/corrida), `consumido` vem
      // false e NADA abaixo é escrito — a segunda tentativa nunca
      // sobrescreve a primeira resposta.
      const consumido = await consumirTokenValidacao(tx, verificacao.batchId);
      if (!consumido) return { ok: false as const, erro: "Esta solicitação já foi respondida." };

      for (const resposta of respostasValidas) {
        await tx.propertyValidationRequest.updateMany({
          where: {
            id: resposta.requestId,
            organizationId: verificacao.organizationId,
            batchId: verificacao.batchId,
            status: "AGUARDANDO_PROPRIETARIO",
          },
          data: {
            decisao: resposta.decisao,
            alteracoesPropostas: (resposta.alteracoesPropostas ?? null) as Prisma.InputJsonValue | undefined,
            status: "AGUARDANDO_ANALISE",
            respondedAt: new Date(),
          },
        });
        await logActivity(
          {
            organizationId: verificacao.organizationId,
            userId: null,
            entity: "PropertyValidationRequest",
            entityId: resposta.requestId,
            action: "respondido_proprietario",
            payload: { decisao: resposta.decisao },
          },
          tx
        );
      }

      return { ok: true as const };
    });

    return resultado;
  });
}
