import { NextResponse, type NextRequest } from "next/server";
import { normalizarHostname } from "@/lib/platform/hostname";

// Redireciona o domínio bruto da DigitalOcean (ex:
// imob-f4vb3.ondigitalocean.app) pro domínio canônico
// (NEXT_PUBLIC_SITE_URL) — ANTES de qualquer outra lógica do proxy
// (src/proxy.ts), porque /app e /platform nunca passam por
// resolverTenantPorHost, que é onde hostnameReservado() já tratava
// esse host como "conhecido" mas nunca redirecionava. Sem isto, o
// painel inteiro (login, dashboard, tudo) ficava igualmente acessível
// por DOIS domínios diferentes, para sempre — inclusive o de e-mails
// de recuperação de senha/convite, que usam NEXT_PUBLIC_SITE_URL e
// nunca o Host da requisição (ver @/lib/acesso-token.ts), então um
// usuário que caísse no domínio bruto por engano nunca tinha como
// voltar sozinho pro de sempre.
//
// Extraído do proxy.ts (não só por organização): o proxy importa
// next-auth no escopo do módulo, o que quebra a importação direta sob
// Vitest fora do runtime do Next — função pura, sem essa dependência,
// é testável isoladamente aqui.
//
// 308 (permanente, preserva método) — nunca 307: este não é um
// redirect condicional de uma requisição específica, é uma declaração
// permanente de qual é o domínio de verdade. `/api/*` nunca passa por
// este middleware (ver `config.matcher` em proxy.ts — "api" está na
// negative-lookahead), então o healthcheck da própria DO
// (`/api/health`) nunca é afetado por isto.
export function resolverRedirectDominioBruto(req: NextRequest): NextResponse | undefined {
  const hostBruto = req.headers.get("host");
  if (!hostBruto) return undefined;

  const host = normalizarHostname(hostBruto);
  if (!host) return undefined;
  if (host !== "ondigitalocean.app" && !host.endsWith(".ondigitalocean.app")) {
    return undefined;
  }

  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
  if (!siteUrl) return undefined;

  let canonico: URL;
  try {
    canonico = new URL(siteUrl);
  } catch {
    return undefined;
  }
  // Nunca redireciona pra si mesmo (ex: NEXT_PUBLIC_SITE_URL ainda não
  // configurado com o domínio real, apontando pro próprio host da DO).
  if (!canonico.hostname || canonico.hostname === host) return undefined;

  const destino = new URL(`${req.nextUrl.pathname}${req.nextUrl.search}`, canonico.origin);
  return NextResponse.redirect(destino, 308);
}
