import { gerarTokenAcesso, hashToken } from "@/lib/acesso-token";
import { getSiteUrl, resolverBasePath } from "@/lib/site-url";
import { buscarHostnameCustomAtivo } from "@/lib/platform/organization-domain";
import { prisma } from "@/lib/prisma";

// =======================================================================
// Token de acesso do PROPRIETÁRIO à validação de imóveis (Fase 145)
// =======================================================================
// Mesma disciplina de InviteToken/PasswordResetToken (ver
// src/lib/acesso-token.ts, de onde `gerarTokenAcesso`/`hashToken` vêm
// reaproveitados, não reimplementados): o token bruto nunca toca o
// banco, só o sha256 (tokenHash). Consumo de uso único por `updateMany`
// com guarda `usedAt: null`, dentro da MESMA transação que grava as
// decisões — nunca uma leitura seguida de escrita separada, que abriria
// janela de replay.
//
// DIFERENÇA DELIBERADA dos tokens de User: um GET nesta página NUNCA
// consome o token (mesmo de um verificador automático de link de
// provedor de e-mail, que abre a URL sozinho) — só a SUBMISSÃO (POST)
// consome. Os tokens de User não precisam dessa distinção porque suas
// páginas também não fazem nada só com o GET.

// Fase 145.1 — 21 dias, não 14: precisa caber as DUAS opções de
// lembrete (7 e 15 dias "antes do vencimento", ver
// LEMBRETE_PRAZOS_VALIDOS/configuracao.ts) com folga real antes do
// link expirar. Com 14 dias, "15 dias antes" era matematicamente
// impossível (nunca dispara um lembrete 15 dias antes de um prazo de
// só 14) — bug real, encontrado ao usar a própria tela de
// configuração, não por teste automatizado.
export const EXPIRACAO_VALIDACAO_DIAS = 21;

export function expiracaoValidacao(): Date {
  return new Date(Date.now() + EXPIRACAO_VALIDACAO_DIAS * 24 * 60 * 60 * 1000);
}

export type ResultadoValidacaoToken =
  | {
      valido: true;
      batchId: string;
      organizationId: string;
      ownerId: string;
    }
  | { valido: false };

// Mesmo formato de "inválido" para token inexistente, expirado ou já
// usado — nunca distingue os três (ver verificarConvite em
// acesso-token.ts para a mesma justificativa: um atacante não deve
// aprender se o token já existiu).
export async function verificarTokenValidacao(token: string): Promise<ResultadoValidacaoToken> {
  const registro = await prisma.propertyValidationBatch.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (!registro || registro.usedAt || registro.expiresAt < new Date()) {
    return { valido: false };
  }
  return {
    valido: true,
    batchId: registro.id,
    organizationId: registro.organizationId,
    ownerId: registro.ownerId,
  };
}

type ClientePrismaValidacao = Pick<typeof prisma, "propertyValidationBatch">;

export async function consumirTokenValidacao(
  tx: ClientePrismaValidacao,
  batchId: string
): Promise<boolean> {
  const { count } = await tx.propertyValidationBatch.updateMany({
    where: { id: batchId, usedAt: null },
    data: { usedAt: new Date() },
  });
  return count === 1;
}

export { gerarTokenAcesso as gerarTokenValidacao, hashToken as hashTokenValidacao };

/**
 * Link público da validação, respeitando domínio próprio ATIVO quando
 * existir, senão o subdomínio/caminho padrão da organização — mesma
 * composição de `urlCanonicaDoImovel` (src/lib/compartilhar-imovel.ts),
 * nunca o Host da requisição (fecha host-header poisoning, igual a todo
 * link de acesso deste produto).
 */
export async function urlPublicaValidacaoImovel(opcoes: {
  organizationId: string;
  orgSlug: string;
  token: string;
}): Promise<string> {
  const hostnameCustom = await buscarHostnameCustomAtivo(opcoes.organizationId);
  const basePath = resolverBasePath(opcoes.orgSlug);
  const caminho = `/validar-imovel/${encodeURIComponent(opcoes.token)}`;
  return hostnameCustom
    ? `https://${hostnameCustom}${caminho}`
    : getSiteUrl(`${basePath}${caminho}`);
}
