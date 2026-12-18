"use client";

import { useEffect, useState } from "react";
import { BannerCookies } from "./BannerCookies";
import { ModalPreferenciasCookies } from "./ModalPreferenciasCookies";
import { EVENTO_ABRIR_PREFERENCIAS } from "@/lib/cookie-consent-store";
import { pushConsentDefault } from "@/lib/analytics-consent-mode";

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

  // Consent Mode v2: sinaliza "tudo negado" incondicionalmente, assim
  // que o site carrega — antes de qualquer decisão do visitante e
  // independente dela. Isso nunca carrega script nenhum nem envia
  // requisição nenhuma por si só (é só uma entrada no dataLayer); existe
  // como segunda camada de proteção para o caso de o GoogleTagManager
  // algum dia montar antes da hora por um bug de regressão.
  useEffect(() => {
    pushConsentDefault();
  }, []);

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
