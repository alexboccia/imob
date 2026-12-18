// Cabeçalhos de segurança + CSP — usado por next.config.ts via
// `headers()`. Isolado num módulo próprio (em vez de inline no config)
// pra poder ser testado/lido separadamente do resto da config do Next.
//
// Mapa de domínio externo → por quê (todos os que o navegador realmente
// carrega hoje; Resend e Neon ficam de fora de propósito — server-only,
// nunca requisitados pelo navegador):
//   - R2 (R2_PUBLIC_URL)         → img-src: fotos/vídeos/plantas dos imóveis
//   - unpkg.com                  → img-src: ícone do marcador do Leaflet
//   - *.tile.openstreetmap.org   → img-src: tiles do mapa (cadastro de imóvel)
//   - viacep.com.br              → connect-src: busca de endereço por CEP
//   - servicodados.ibge.gov.br   → connect-src: lista de municípios por UF
//   - *.sentry.io / *.ingest.*.sentry.io → connect-src: eventos de erro
//   - www.google.com             → frame-src: mapa embarcado na página do imóvel
//   - www.youtube.com, player.vimeo.com → frame-src: vídeo do imóvel (link de embed)
//   - www.googletagmanager.com   → script-src/connect-src/img-src: contêiner
//     GTM do site institucional (GoogleTagManager.tsx) — confirmado por
//     teste real que SEM isso o navegador bloqueia o próprio gtm.js por CSP
//     (o script ficava no DOM mas a requisição nunca completava). O img-src
//     foi adicionado depois (validação em produção pelo Tag Assistant):
//     algumas tags do próprio contêiner (ex: diagnóstico/"td" e pixel de
//     fallback "a") carregam como <img>, não <script>/fetch — sem
//     img-src liberado o navegador bloqueava essas duas requisições
//     (confirmado no console: violação da diretiva img-src para
//     googletagmanager.com/td e /a), mesmo com o gtm.js já rodando e a tag
//     GA4 já tendo disparado com sucesso por script-src/connect-src.
//   - www.google-analytics.com, analytics.google.com → connect-src: hits do
//     GA4 publicado dentro do contêiner (confirmado por requisição de rede
//     real, não só por configuração — ver docs/tecnico/fase-142-google-tag-
//     manager/). *.google-analytics.com usa curinga de propósito: o GA4
//     distribui a coleta entre subdomínios regionais (ex: region1.google-
//     analytics.com) que não têm uma lista pública fechada e finita de
//     nomes — restringir ao host exato observado num único teste local
//     quebraria para visitantes servidos por outra região, sem ganho real
//     de segurança (o domínio-pai já é do próprio Google).
//
//   Avaliado (Fase 142) se dava pra restringir estes 3 domínios SÓ ao host
//   institucional (CSP por host, não por path) via src/proxy.ts, em vez de
//   liberar no site inteiro: descartado por risco, não por impossibilidade
//   — não há garantia, sem testar contra produção de verdade, de que um
//   header CSP setado no response do middleware substitui (em vez de
//   SOMAR a) o que next.config.ts `headers()` aplica depois por cima;
//   enviar duas CSPs com valores diferentes pro MESMO header soma como
//   interseção (a mais restritiva vence) nos navegadores, o que arrisca
//   reintroduzir silenciosamente o próprio bug que esta mudança corrige
//   (GTM bloqueado) sem nenhum teste automatizado detectando — pior do que
//   manter a liberação site-wide, hoje comprovadamente dormente fora de
//   institucional/layout.tsx (nenhum outro componente importa
//   GoogleTagManager; confirmado tanto por grep quanto por teste real
//   visitando /app/login e /platform/login: zero requisição ao Google,
//   zero <script id="gtm-script"> no DOM).

type ImagemHost = { protocol: "https"; hostname: string };

function hostR2(): ImagemHost | null {
  const url = process.env.R2_PUBLIC_URL;
  if (!url) return null;
  try {
    return { protocol: "https", hostname: new URL(url).hostname };
  } catch {
    return null;
  }
}

export const R2_IMAGE_HOST = hostR2();

function construirCsp(producao: boolean): string {
  const imgSrc = [
    "'self'",
    "data:",
    "blob:",
    "https://unpkg.com",
    "https://*.tile.openstreetmap.org",
    "https://www.googletagmanager.com",
  ];
  if (R2_IMAGE_HOST) imgSrc.push(`https://${R2_IMAGE_HOST.hostname}`);

  const diretivas: Record<string, string[]> = {
    "default-src": ["'self'"],
    // 'unsafe-inline' aqui é uma concessão deliberada, testada, não um
    // descuido: sem nonce (que exigiria renderização dinâmica em todas as
    // páginas — incompatível com as páginas hoje estáticas, ver README) o
    // próprio Next.js injeta script inline pro streaming/hidratação do
    // RSC. Testei removendo 'unsafe-inline' (ver README, seção Headers de
    // segurança): a hidratação quebra de verdade — "Executing inline
    // script violates..." em toda página. Próximo passo de endurecimento
    // seria nonce via proxy.ts, não feito aqui (força dynamic rendering
    // em tudo). 'unsafe-eval' só fora de produção — modo dev do React usa
    // eval() pra reconstruir stack trace; nunca em produção.
    "script-src": [
      "'self'",
      "'unsafe-inline'",
      ...(producao ? [] : ["'unsafe-eval'"]),
      "https://www.googletagmanager.com",
    ],
    // Mesma lógica, mais inevitável ainda: `style={{...}}` (React inline
    // style attribute) aparece em vários componentes com valor dinâmico
    // (ex: MapaLocalizacao, global-error.tsx) — não dá pra virar classe
    // CSS estática sem literalmente reescrever esses componentes, fora do
    // escopo desta fase.
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": imgSrc,
    "font-src": ["'self'", "data:"],
    "connect-src": [
      "'self'",
      "https://viacep.com.br",
      "https://servicodados.ibge.gov.br",
      "https://*.sentry.io",
      "https://*.ingest.sentry.io",
      "https://*.ingest.us.sentry.io",
      "https://*.ingest.de.sentry.io",
      "https://www.googletagmanager.com",
      "https://www.google-analytics.com",
      "https://*.google-analytics.com",
      "https://analytics.google.com",
    ],
    "frame-src": ["https://www.google.com", "https://www.youtube.com", "https://player.vimeo.com"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    // Defesa contra clickjacking — X-Frame-Options: DENY (abaixo) cobre o
    // mesmo caso pra navegadores que não leem frame-ancestors.
    "frame-ancestors": ["'none'"],
  };

  if (producao) diretivas["upgrade-insecure-requests"] = [];

  return Object.entries(diretivas)
    .map(([nome, valores]) => (valores.length > 0 ? `${nome} ${valores.join(" ")}` : nome))
    .join("; ");
}

export function construirHeadersSeguranca(): { key: string; value: string }[] {
  const producao = process.env.NODE_ENV === "production";

  const headers: { key: string; value: string }[] = [
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
    {
      key: "Permissions-Policy",
      value: [
        "camera=()",
        "microphone=()",
        "geolocation=()",
        "payment=()",
        "usb=()",
        "gyroscope=()",
        "magnetometer=()",
        "accelerometer=()",
        "interest-cohort=()",
      ].join(", "),
    },
    // Ver comentário de frame-ancestors acima — os dois juntos, não um ou
    // outro, pra cobrir tanto navegador antigo quanto novo.
    { key: "X-Frame-Options", value: "DENY" },
    { key: "Content-Security-Policy", value: construirCsp(producao) },
  ];

  // Só em produção com HTTPS de verdade — em dev (http://localhost) e no
  // build de teste do CI (NODE_ENV=test), HSTS forçaria HTTPS numa origem
  // que não tem certificado nenhum.
  if (producao) {
    headers.push({
      key: "Strict-Transport-Security",
      value: "max-age=63072000; includeSubDomains; preload",
    });
  }

  return headers;
}
