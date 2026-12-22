import { NextResponse } from "next/server";
import type { IntegrationProvider } from "@/generated/prisma/enums";
import { withOrganization } from "@/lib/tenant-context";
import {
  resolverIntegracaoPorToken,
  gerarFeedParaIntegracao,
} from "@/lib/integracoes/feed-service";

const PROVIDERS_VALIDOS: readonly IntegrationProvider[] = [
  "CRECI",
  "EIMOVEL",
  "BUSKAZA",
  "DEZTOP",
  "LOFT",
];

// Feed PÚBLICO de propósito — quem lê isto é o robô do portal externo
// (CRECI, EIMOVEL, Loft), que nunca tem sessão. A autorização aqui não
// é login nenhum: é o próprio token na URL, só conhecido por quem a
// organização configurou e colou no painel do portal (mesmo modelo de
// segredo de convite/recuperação de senha, ver acesso-token.ts).
//
// permitirDemo: false SEMPRE nesta rota — é a única porta de saída real
// pra fora do sistema, e nenhuma organização isDemo=true pode ter
// conteúdo de verdade alcançável por um portal externo real (ver
// gerarFeedParaIntegracao). Organização Demo nesta URL recebe 404, não
// um feed vazio — não revela sequer que a integração existe.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ provider: string; token: string }> }
) {
  const { provider, token } = await params;

  if (!PROVIDERS_VALIDOS.includes(provider as IntegrationProvider)) {
    return new NextResponse(null, { status: 404 });
  }

  const integracao = await resolverIntegracaoPorToken(provider as IntegrationProvider, token);
  if (!integracao) return new NextResponse(null, { status: 404 });

  const resultado = await withOrganization(integracao.organizationId, () =>
    gerarFeedParaIntegracao(integracao, { permitirDemo: false })
  );
  if (!resultado) return new NextResponse(null, { status: 404 });

  return new NextResponse(resultado.xml, {
    status: 200,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      // Portais consultados aqui leem no máximo a cada ~12h (ver
      // provedores.ts) — cache curto evita gerar o XML de novo a cada
      // retry de rede do próprio portal, sem arriscar servir conteúdo
      // velho na próxima leitura programada.
      "Cache-Control": "public, max-age=300",
    },
  });
}
