import { normalizarHostname } from "@/lib/platform/hostname";

// Fase 143 — resolve a origem (protocolo + host) confiável pra construir
// o Location de redirects absolutos dentro do middleware (src/proxy.ts).
//
// NUNCA usar req.nextUrl.origin pra isto: reproduzido em produção na
// DigitalOcean App Platform, toda resposta 307 do middleware (ex: GET
// não-autenticado em /app/configuracoes, sem nenhuma ação do usuário)
// devolvia `Location: https://imob-f4vb3.ondigitalocean.app/app/login`
// — mesmo a requisição tendo chegado por demo.syntaks.com.br. A DO
// forwarda, por trás do Cloudflare, o hostname interno .ondigitalocean.app
// num header que o próprio Next.js usa pra montar nextUrl.origin
// (provavelmente X-Forwarded-Host), nunca o domínio público real.
//
// O resto do projeto já tinha decidido confiar só no Host bruto da
// requisição, nunca em X-Forwarded-Host (ver resolverTenantPorHost e
// resolverOrigemPublicacao — mesmo racional de src/lib/client-ip.ts pra
// IP) — esta função aplica a MESMA decisão aqui, de um jeito puro e
// testável sem precisar mockar NextRequest inteiro.
//
// `origemFallback` só é usado quando o Host bruto está ausente ou é
// estruturalmente inválido (nunca deveria acontecer numa requisição HTTP
// real) — rede de segurança, não o caminho normal.
export function origemConfiavel(hostBruto: string | null, protocolo: string, origemFallback: string): string {
  if (hostBruto && normalizarHostname(hostBruto)) {
    return `${protocolo}//${hostBruto.toLowerCase()}`;
  }
  return origemFallback;
}
