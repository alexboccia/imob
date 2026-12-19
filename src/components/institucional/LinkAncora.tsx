"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { MouseEvent, ReactNode } from "react";

// Altura do <header> institucional (sticky top-0, h-19 = 76px) — o alvo
// do scroll precisa descontar isto, senão a seção fica parcialmente
// escondida atrás do cabeçalho fixo.
const ALTURA_HEADER_PX = 76;

// Only para links no formato "/#id" (âncora da Home institucional) — usado
// pelo menu principal (Header), pelo rodapé (Footer) e pelos CTAs da
// própria Home que apontam pra uma seção dela mesma.
//
// Intercepta o clique SÓ quando a pessoa já está na Home (pathname "/"):
// nesse caso, em vez do salto instantâneo padrão do navegador pra um
// href com hash, rola suavemente até a seção. Clicando a partir de
// qualquer outra página institucional (ex: /planos), o Link navega
// normal pra Home com o hash — o navegador resolve o salto sozinho após
// o carregamento, sem a suavização (fora de escopo: exigiria detectar a
// chegada com hash numa página nova já renderizada, antes de rolar).
export function LinkAncora({
  href,
  className,
  children,
}: {
  href: string;
  className?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();

  function aoClicar(evento: MouseEvent<HTMLAnchorElement>) {
    const [caminho, id] = href.split("#");
    if (!id) return;
    if (caminho !== "/" && caminho !== "") return;
    if (pathname !== "/") return;

    const alvo = document.getElementById(id);
    if (!alvo) return;

    evento.preventDefault();
    const topo = alvo.getBoundingClientRect().top + window.scrollY - ALTURA_HEADER_PX;
    window.scrollTo({ top: topo, behavior: "smooth" });
    window.history.pushState(null, "", href);
  }

  return (
    <Link href={href} className={className} onClick={aoClicar}>
      {children}
    </Link>
  );
}
