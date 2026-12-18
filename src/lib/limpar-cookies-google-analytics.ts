// Melhor esforço de remoção dos cookies do Google Analytics (_ga,
// _ga_<id-do-fluxo>) após revogação — pedido explícito da auditoria de
// cookies. "Melhor esforço" em dois sentidos:
//
// 1. O nome exato do sufixo de _ga_* é derivado internamente pelo GA4 a
//    partir do ID numérico da propriedade (não do measurement ID
//    G-...), então não dá pra prever o nome exato sem lê-lo do próprio
//    document.cookie — por isso o filtro é por prefixo, não por nome
//    fixo.
// 2. Só tentamos o hostname exato (com e sem domain= explícito) — de
//    propósito NÃO tentamos adivinhar um "domínio raiz" tipo
//    ".syntaks.com.br" a partir do hostname (ex: cortando os 2 últimos
//    rótulos): isso quebra silenciosamente para TLDs de 2 níveis como
//    .com.br (daria ".com.br", um sufixo público — o navegador recusa
//    cookie nesse domínio, e pior, cortar errado é pior que não cortar).
//    Resolver isso direito exigiria uma lista de sufixos públicos (PSL),
//    e novas dependências não foram autorizadas nesta etapa. Na
//    configuração padrão do GA4 ("Cookie Domain: auto" sem nada
//    adicional, que é o padrão em praticamente toda configuração nova),
//    o cookie já é gravado sem atributo domain (host-only) — é
//    exatamente o caso que os dois primeiros candidatos cobrem. Só fica
//    sem cobertura o caso em que alguém, de propósito, alargou o
//    domínio do cookie nas configurações do contêiner GTM — fora da
//    nossa visibilidade de código mesmo.

export interface AlvoLimpezaCookies {
  doc: { cookie: string };
  hostname: string;
}

function nomesDeCookiesAnaliticos(cookieString: string): string[] {
  const nomes = cookieString
    .split(";")
    .map((parte) => parte.trim().split("=")[0])
    .filter((nome) => nome === "_ga" || nome.startsWith("_ga_"));
  return [...new Set(nomes)];
}

function dominiosParaTentar(hostname: string): (string | null)[] {
  return [null, hostname, `.${hostname}`];
}

export function limparCookiesGoogleAnalytics({ doc, hostname }: AlvoLimpezaCookies): string[] {
  const nomes = nomesDeCookiesAnaliticos(doc.cookie);
  if (nomes.length === 0) return [];

  const dominios = dominiosParaTentar(hostname);
  for (const nome of nomes) {
    for (const dominio of dominios) {
      const atributoDominio = dominio ? `; domain=${dominio}` : "";
      doc.cookie = `${nome}=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/${atributoDominio}`;
    }
  }

  return nomes;
}
