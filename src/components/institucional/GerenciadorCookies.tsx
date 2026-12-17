"use client";

import { useEffect, useState } from "react";
import { BannerCookies } from "./BannerCookies";
import { ModalPreferenciasCookies } from "./ModalPreferenciasCookies";
import { EVENTO_ABRIR_PREFERENCIAS } from "@/lib/cookie-consent-store";

// Montado uma única vez em institucional/layout.tsx — nunca em
// /app/layout.tsx nem /platform (o pedido restringe isto ao site
// institucional). Une banner e modal porque os dois compartilham o
// mesmo estado de "aberto": o link "Personalizar" do banner e o link
// "Preferências de cookies" do rodapé (em Footer.tsx, outra parte da
// árvore) abrem o MESMO modal — o rodapé avisa por evento de window
// (EVENTO_ABRIR_PREFERENCIAS) em vez de Context, já que as duas partes
// não têm um ancestral comum fácil de instrumentar.
export function GerenciadorCookies() {
  const [modalAberto, setModalAberto] = useState(false);

  useEffect(() => {
    const abrir = () => setModalAberto(true);
    window.addEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);
    return () => window.removeEventListener(EVENTO_ABRIR_PREFERENCIAS, abrir);
  }, []);

  return (
    <>
      <BannerCookies onPersonalizar={() => setModalAberto(true)} />
      <ModalPreferenciasCookies aberto={modalAberto} aoFechar={() => setModalAberto(false)} />
    </>
  );
}
