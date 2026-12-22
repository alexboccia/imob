import type { IntegrationProvider } from "@/generated/prisma/enums";
import { gerarTokenAcesso, hashToken } from "@/lib/acesso-token";
import { getSiteUrl } from "@/lib/site-url";

// Mesmo padrão de segredo de convite/recuperação de senha
// (src/lib/acesso-token.ts): o valor bruto nunca é persistido, só o
// hash. Diferença deliberada: este token NÃO expira — é uma credencial
// de longa duração que o portal externo guarda na própria configuração
// de importação (ele lê a mesma URL todo dia, às vezes por anos), não
// um segredo de uso único.
export function gerarTokenFeed(): string {
  return gerarTokenAcesso();
}

export function hashTokenFeed(tokenBruto: string): string {
  return hashToken(tokenBruto);
}

// Sem sufixo .xml na URL de propósito — route segment dinâmico do Next
// (src/app/api/integracoes/feed/[provider]/[token]/route.ts) não
// precisa de extensão pra funcionar, e evita lidar com o ponto dentro
// do parâmetro de rota. O Content-Type da resposta (application/xml) é
// quem diz ao portal o que ele está lendo, não a extensão da URL.
export function urlFeed(provider: IntegrationProvider, tokenBruto: string): string {
  return getSiteUrl(`/api/integracoes/feed/${provider}/${tokenBruto}`);
}
