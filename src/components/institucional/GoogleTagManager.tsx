"use client";

import { useEffect, useRef } from "react";
import Script from "next/script";
import { usePathname } from "next/navigation";
import { useConsentimento } from "@/lib/cookie-consent-store";
import { atualizarConsentMode } from "@/lib/analytics-consent-mode";
import { limparCookiesGoogleAnalytics } from "@/lib/limpar-cookies-google-analytics";
import { pushPageViewSpa, urlSemQueryNemFragmento } from "@/lib/analytics-page-view-spa";

// Container da Syntaks no Google Tag Manager (não é segredo — o próprio
// GTM espera que esse id apareça no HTML público de qualquer site que o
// use). Dentro dele está publicado o GA4 (G-QTD7L31DLY, fluxo
// 16573668816) — confirmado por teste real de rede, não só por leitura
// de configuração (ver docs/tecnico/fase-142-google-tag-manager/).
// GTM-NL4KPPQC é o contêiner da conta própria da Syntaks (vinculada a
// contato@syntaks.com.br); substituiu GTM-5W39Q2G3 (conta anterior, ver
// histórico na documentação da fase) — GA4 e fluxo continuam os mesmos.
const GTM_ID = "GTM-NL4KPPQC";

// Sobrevive a remounts do componente dentro da MESMA carga de documento
// (ex: revogar e reautorizar sem reload de verdade) — nunca a um reload
// real, porque é reatribuído a `false` a cada execução do módulo.
let gtmJaCarregouNestaPagina = false;

// Carregado só com consentimento válido para a categoria "analíticos"
// (Política de Cookies, seções 6 e 7) — nunca antes da autorização,
// nunca quando ainda não há manifestação (useConsentimento() retorna
// undefined no SSR/primeira checagem, e null sem consentimento válido;
// só true de categorias.analiticos libera). Montado em
// institucional/layout.tsx, nunca em /app ou /platform — restrito ao
// site institucional, como a política promete.
//
// Revogação (effect cleanup abaixo) não depende de reload MANUAL do
// visitante: nós mesmos disparamos um reload automático controlado,
// porque remover a tag <script> do DOM não desfaz o que o gtm.js já
// inicializou em memória (listeners, temporizadores, tags já disparadas)
// — é a única forma confiável de garantir que nada continue rodando
// depois da revogação. Antes disso, ainda sinalizamos Consent Mode
// denied (pra qualquer requisição que esteja literalmente em voo nesse
// instante) e tentamos apagar os cookies _ga/_ga_* já gravados.
export function GoogleTagManager() {
  const registro = useConsentimento();
  const autorizado = registro?.categorias.analiticos === true;
  const pathname = usePathname();
  // Guarda o ÚLTIMO pathname já contado (não só o primeiro) — necessário
  // pra voltar/avançar do navegador contarem de novo corretamente (ex:
  // A -> B -> A precisa contar os 3, não só os 2 primeiros). `null`
  // também cobre, de brinde, o duplo-disparo do efeito em React Strict
  // Mode (dev): a segunda execução vê o MESMO pathname da primeira e é
  // ignorada — nunca conta a mesma carga de página duas vezes.
  const ultimoPathnameContadoRef = useRef<string | null>(null);
  // URL (sem query string nem fragmento — ver urlSemQueryNemFragmento)
  // da última página efetivamente contada; vira o `pageReferrer` da
  // PRÓXIMA navegação. Guardado à parte do pathname porque o referrer
  // precisa da URL inteira (origin + path), não só do path.
  const ultimaUrlContadaRef = useRef<string | null>(null);

  useEffect(() => {
    if (!autorizado) return;

    gtmJaCarregouNestaPagina = true;
    atualizarConsentMode(true);

    return () => {
      atualizarConsentMode(false);
      limparCookiesGoogleAnalytics({ doc: document, hostname: window.location.hostname });
      if (gtmJaCarregouNestaPagina) {
        gtmJaCarregouNestaPagina = false;
        window.location.reload();
      }
    };
  }, [autorizado]);

  // Navegação client-side (SPA) do App Router não recarrega o
  // documento — o page_view automático do gtm.js só conta o load
  // inicial. Aqui completamos a métrica: a PRIMEIRA vez que este efeito
  // roda com consentimento concedido é sempre esse mesmo load inicial
  // (já contado), nunca reconta; só pathnames DIFERENTES do último
  // contado disparam o evento de visualização virtual. Ver
  // src/lib/analytics-page-view-spa.ts pro porquê do nome de evento
  // próprio, e a documentação da fase pra configuração necessária no
  // painel do GTM (este evento sozinho não aparece no GA4 sem um
  // gatilho configurado lá pra escutá-lo). `pageReferrer` é calculado
  // aqui, não lido de `document.referrer` — o navegador só preenche esse
  // valor no carregamento real da página e nunca o atualiza em
  // navegação via pushState/replaceState, então ele ficaria preso ao
  // referrer do primeiro acesso em toda visualização virtual seguinte.
  useEffect(() => {
    if (!autorizado) return;

    const urlAtualSemQueryNemFragmento = urlSemQueryNemFragmento(window.location.href);

    if (ultimoPathnameContadoRef.current === null) {
      ultimoPathnameContadoRef.current = pathname;
      ultimaUrlContadaRef.current = urlAtualSemQueryNemFragmento;
      return;
    }
    if (pathname === ultimoPathnameContadoRef.current) return;

    const pageReferrer = ultimaUrlContadaRef.current ?? "";
    ultimoPathnameContadoRef.current = pathname;
    ultimaUrlContadaRef.current = urlAtualSemQueryNemFragmento;
    pushPageViewSpa({
      pagePath: pathname,
      pageLocation: urlAtualSemQueryNemFragmento,
      pageTitle: document.title,
      pageReferrer,
    });
  }, [pathname, autorizado]);

  if (!autorizado) return null;

  return (
    <Script id="gtm-script" strategy="afterInteractive">
      {`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','${GTM_ID}');`}
    </Script>
  );
}
