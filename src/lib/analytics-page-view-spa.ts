// Evento de "visualização de página virtual" pra navegação client-side
// (SPA) do App Router — ver GoogleTagManager.tsx pra quem dispara isto e
// docs/tecnico/fase-142-google-tag-manager/ pra configuração necessária
// no painel do GTM (este evento sozinho não produz nada visível no GA4
// sem um gatilho + tag configurados lá pra escutá-lo).
//
// De propósito NÃO se chama "page_view": esse nome é o eventname nativo
// que o próprio gtm.js/GA4 já usa pro carregamento inicial da página —
// reutilizá-lo aqui criaria ambiguidade com qualquer mecanismo nativo do
// Google que porventura já escute por esse nome exato (ex: Medição
// otimizada do GA4, "Alterações no histórico do navegador" — ver
// decisão na documentação da fase). Um nome de evento próprio evita
// dependência de nenhuma configuração externa.

export const EVENTO_PAGE_VIEW_SPA = "syntaks_virtual_pageview";

// O site institucional não tem nenhuma rota que precise de query string
// ou fragmento pra funcionar (nenhum componente institucional lê
// searchParams) — mas nada no roteamento valida ou rejeita query string
// em requisições reais (decidirRotaInstitucional decide só por
// pathname). Um link externo malformado ou malicioso
// (ex: /planos?email=fulano@exemplo.com) ainda responde 200 normalmente.
// Sem esta limpeza, esse valor iria parar em `pageLocation` e, pior,
// seria carregado adiante como `pageReferrer` do PRÓXIMO evento — essa
// função garante que só origin+pathname chegam ao GA4, nunca query
// string nem fragmento.
export function urlSemQueryNemFragmento(url: string): string {
  try {
    const u = new URL(url);
    return `${u.origin}${u.pathname}`;
  } catch {
    return url;
  }
}

interface JanelaComDataLayer {
  dataLayer?: unknown[];
}

function janelaPadrao(): JanelaComDataLayer {
  return window as unknown as JanelaComDataLayer;
}

export interface DadosPageViewSpa {
  pagePath: string;
  pageLocation: string;
  pageTitle: string;
  // URL da página anterior DENTRO da própria SPA — não confundir com
  // `document.referrer`, que o navegador só preenche no carregamento real
  // (hard load) e nunca atualiza em navegação via pushState/replaceState.
  // Quem monta esse valor é GoogleTagManager.tsx, a partir do próprio
  // histórico de navegação que ele já rastreia.
  pageReferrer: string;
}

export function pushPageViewSpa(dados: DadosPageViewSpa, janela?: JanelaComDataLayer) {
  const w = janela ?? janelaPadrao();
  w.dataLayer = w.dataLayer ?? [];
  w.dataLayer.push({ event: EVENTO_PAGE_VIEW_SPA, ...dados });
}
