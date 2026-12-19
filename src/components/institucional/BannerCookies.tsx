"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { useConsentimento, aceitarTodos, recusarOpcionais } from "@/lib/cookie-consent-store";

// Banner discreto, exibido no primeiro acesso do visitante institucional
// e enquanto não houver uma preferência válida registrada (ver
// @/lib/cookie-consent.ts — fail-closed: qualquer dúvida mostra o
// banner). Ações "Recusar opcionais" e "Aceitar todos" têm o MESMO peso
// visual (dois Button, variantes diferentes mas mesmo tamanho), como
// pedido — nenhum dos dois é visualmente mais convidativo que o outro.
export function BannerCookies({ onPersonalizar }: { onPersonalizar: () => void }) {
  const registro = useConsentimento();
  const deveAparecer = registro === null;

  // Diferente do ModalPreferenciasCookies (Dialog do Radix, que já traz
  // Presence + animate-in/out prontos), aqui é só useSyncExternalStore —
  // a entrada e a saída são as duas resolvidas em CSS (`deveAparecer`
  // direto na className, sem desmontar o elemento quando ele devia
  // sumir: só fica inacessível via pointer-events-none/aria-hidden).
  // `visivel` existe só pra disparar a transição de ENTRADA: o
  // primeiro render em que o banner passa a existir já o pinta na
  // posição final seria instantâneo sem transição nenhuma pra animar —
  // o rAF garante que o navegador pinte a posição oculta primeiro.
  const [visivel, setVisivel] = useState(false);

  useEffect(() => {
    if (!deveAparecer) return;
    const id = requestAnimationFrame(() => setVisivel(true));
    return () => cancelAnimationFrame(id);
  }, [deveAparecer]);

  // undefined = ainda não verificado (evita flash na hidratação).
  if (registro === undefined) return null;

  const mostrarAberto = deveAparecer && visivel;

  return (
    <div
      role="region"
      aria-label="Preferências de cookies"
      aria-hidden={!deveAparecer}
      className={`fixed inset-x-0 bottom-0 z-40 border-t bg-background px-6 py-5 shadow-[0_-4px_16px_rgba(0,0,0,0.08)] transition-all duration-300 ease-out ${
        mostrarAberto ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-full opacity-0"
      }`}
    >
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4">
        <div className="max-w-2xl space-y-1.5">
          <p className="font-bold" style={{ color: "var(--syntaks-navy)" }}>
            Sua privacidade é importante
          </p>
          <p className="text-sm text-slate-600">
            Utilizamos cookies essenciais para garantir o funcionamento e a segurança do site. Com
            sua autorização, utilizamos cookies opcionais para melhorar sua experiência e analisar
            a navegação. Saiba mais na{" "}
            <Link
              href="/politica-de-privacidade"
              className="underline underline-offset-2 hover:text-[var(--syntaks-blue)]"
            >
              Política de Privacidade
            </Link>{" "}
            e na{" "}
            <Link
              href="/politica-de-cookies"
              className="underline underline-offset-2 hover:text-[var(--syntaks-blue)]"
            >
              Política de Cookies
            </Link>
            .
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onPersonalizar}
            className="text-sm font-semibold text-slate-600 underline-offset-4 hover:underline"
          >
            Personalizar
          </button>
          <Button variant="outline" onClick={recusarOpcionais}>
            Recusar opcionais
          </Button>
          <Button onClick={aceitarTodos}>Aceitar todos</Button>
        </div>
      </div>
    </div>
  );
}
