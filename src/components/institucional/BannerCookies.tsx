"use client";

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

  // undefined = ainda não verificado (evita flash na hidratação); valor
  // não-null = já existe consentimento válido, banner não aparece.
  if (registro === undefined || registro !== null) return null;

  return (
    <div
      role="region"
      aria-label="Preferências de cookies"
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background px-6 py-5 shadow-[0_-4px_16px_rgba(0,0,0,0.08)]"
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
