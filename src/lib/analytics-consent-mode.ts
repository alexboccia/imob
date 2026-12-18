// Google Consent Mode v2 — sinalização que acompanha (nunca substitui) o
// bloqueio de carregamento do próprio GTM: ver GoogleTagManager.tsx para
// o porquê de ainda assim valer a pena (defesa em profundidade contra
// corrida entre "container já carregado" e "preferência acabou de
// mudar", e contra qualquer tag dentro do contêiner que respeite o
// Consent Mode nativamente).
//
// Usa o mesmo formato de array que o snippet oficial do Google produz
// (gtag(...) empilha `arguments`, que é array-like nessa mesma forma
// posicional) — o GTM interpreta os dois formatos da mesma maneira.

interface JanelaComDataLayer {
  dataLayer?: unknown[];
}

// Nunca referencia `window` no topo do módulo nem em default de
// parâmetro: este arquivo é importado por componentes "use client", mas
// o código deles ainda roda uma vez no servidor (SSR) antes de
// hidratar — `window` não existe lá. Resolvido dentro da própria função,
// que só é chamada de dentro de useEffect (cliente, depois do mount).
function janelaPadrao(): JanelaComDataLayer {
  return window as unknown as JanelaComDataLayer;
}

function dataLayerDe(janela: JanelaComDataLayer): unknown[] {
  janela.dataLayer = janela.dataLayer ?? [];
  return janela.dataLayer;
}

export function pushConsentDefault(janela?: JanelaComDataLayer) {
  dataLayerDe(janela ?? janelaPadrao()).push([
    "consent",
    "default",
    {
      ad_storage: "denied",
      ad_user_data: "denied",
      ad_personalization: "denied",
      analytics_storage: "denied",
    },
  ]);
}

export function atualizarConsentMode(analiticos: boolean, janela?: JanelaComDataLayer) {
  dataLayerDe(janela ?? janelaPadrao()).push([
    "consent",
    "update",
    { analytics_storage: analiticos ? "granted" : "denied" },
  ]);
}
