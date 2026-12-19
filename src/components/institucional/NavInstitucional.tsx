"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";

// Seções da home (page.tsx) observadas para destacar o link correspondente
// enquanto o visitante rola a página — "Planos" fica de fora porque é uma
// rota de verdade (/planos), não uma seção da home: seu destaque é só
// comparar pathname, sem IntersectionObserver.
const SECOES_OBSERVADAS = ["funcionalidades", "site-imobiliario", "faq"];

const LINKS: { href: string; rotulo: string; secao: string | null }[] = [
  { href: "/#funcionalidades", rotulo: "Funcionalidades", secao: "funcionalidades" },
  { href: "/#site-imobiliario", rotulo: "Site imobiliário", secao: "site-imobiliario" },
  { href: "/planos", rotulo: "Planos", secao: null },
  { href: "/#faq", rotulo: "FAQ", secao: "faq" },
];

// -84px no topo compensa o header fixo (76px + margem); -60% no fundo faz a
// "linha de corte" ficar perto do topo da viewport, trocando o destaque assim
// que a próxima seção começa a aparecer, não só quando ocupa a tela toda.
const OPCOES_OBSERVER: IntersectionObserverInit = { rootMargin: "-84px 0px -60% 0px", threshold: 0 };

function useSecaoVisivel(ativo: boolean): string | null {
  const [secaoVisivel, setSecaoVisivel] = useState<string | null>(null);

  useEffect(() => {
    if (!ativo) return;

    const elementos = SECOES_OBSERVADAS.map((id) => document.getElementById(id)).filter(
      (elemento): elemento is HTMLElement => elemento !== null,
    );
    if (elementos.length === 0) return;

    const observer = new IntersectionObserver((entradas) => {
      const visivel = entradas.find((entrada) => entrada.isIntersecting);
      if (visivel) setSecaoVisivel(visivel.target.id);
    }, OPCOES_OBSERVER);

    elementos.forEach((elemento) => observer.observe(elemento));
    return () => observer.disconnect();
  }, [ativo]);

  return secaoVisivel;
}

export function NavInstitucional() {
  const pathname = usePathname();
  const naHome = pathname === "/";
  const secaoVisivel = useSecaoVisivel(naHome);

  return (
    <nav className="hidden items-center gap-7 text-sm font-semibold sm:flex">
      {LINKS.map(({ href, rotulo, secao }) => {
        const ativo = secao === null ? pathname === href : naHome && secaoVisivel === secao;
        return (
          <Link
            key={href}
            href={href}
            className={ativo ? "text-[var(--syntaks-blue)]" : "text-slate-600 hover:text-[var(--syntaks-blue)]"}
          >
            {rotulo}
          </Link>
        );
      })}
    </nav>
  );
}
