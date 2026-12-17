"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import {
  useConsentimento,
  aceitarTodos,
  recusarOpcionais,
  salvarPreferencias,
} from "@/lib/cookie-consent-store";

// Modal de preferências — aberto pelo banner ("Personalizar") e pelo link
// "Preferências de cookies" do rodapé (via EVENTO_ABRIR_PREFERENCIAS, ver
// GerenciadorCookies.tsx). Mesma tela serve pra consultar, alterar e
// revogar uma escolha já feita — nunca é só uma página estática (pedido
// explícito). Fechar sem escolher nada (X do Dialog, Escape, clique fora)
// preserva a preferência existente, sem gravar nada.
//
// Cookies funcionais foram removidos desta etapa (decisão aprovada): só
// duas categorias, necessários (sempre ativo, travado) e analíticos.
export function ModalPreferenciasCookies({
  aberto,
  aoFechar,
}: {
  aberto: boolean;
  aoFechar: () => void;
}) {
  const registro = useConsentimento();
  // null = visitante ainda não mexeu no toggle nesta abertura do modal —
  // nesse caso o valor exibido vem do que já está salvo. Derivado no
  // render (nunca em efeito): sincronizar estado local com uma prop via
  // useEffect é o padrão que o React recomenda evitar (causa uma
  // renderização em cascata desnecessária).
  const [analiticosAlterado, setAnaliticosAlterado] = useState<boolean | null>(null);
  const analiticos = analiticosAlterado ?? registro?.categorias.analiticos ?? false;

  function fechar() {
    // Zera a alteração não salva — a próxima abertura volta a refletir
    // o que está salvo de verdade, nunca o que ficou de uma edição
    // anterior descartada.
    setAnaliticosAlterado(null);
    aoFechar();
  }

  return (
    <Dialog
      open={aberto}
      onOpenChange={(open) => {
        if (!open) fechar();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Preferências de cookies</DialogTitle>
          <DialogDescription>Syntaks — Privacidade e proteção de dados</DialogDescription>
        </DialogHeader>

        <p className="text-sm text-slate-600">
          Gerencie suas preferências e escolha quais categorias de cookies deseja autorizar. Você
          poderá alterar suas escolhas a qualquer momento.
        </p>

        <div className="space-y-3">
          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div>
              <p className="text-sm font-semibold">Cookies estritamente necessários</p>
              <p className="text-xs text-slate-500">
                Garantem o funcionamento, a segurança e os recursos essenciais do site.
              </p>
            </div>
            <Switch
              checked
              disabled
              aria-label="Cookies estritamente necessários — sempre ativos"
              className="mt-0.5 shrink-0"
            />
          </div>

          <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
            <div>
              <p className="text-sm font-semibold">Cookies analíticos</p>
              <p className="text-xs text-slate-500">
                Ajudam a compreender a utilização do site e melhorar seu desempenho, por meio de
                ferramentas como o Google Analytics.
              </p>
            </div>
            <Switch
              checked={analiticos}
              onCheckedChange={setAnaliticosAlterado}
              aria-label="Cookies analíticos"
              className="mt-0.5 shrink-0"
            />
          </div>
        </div>

        <p className="text-xs text-slate-500">
          <Link href="/politica-de-privacidade" className="underline hover:text-[var(--syntaks-blue)]">
            Política de Privacidade
          </Link>
          {" · "}
          <Link href="/politica-de-cookies" className="underline hover:text-[var(--syntaks-blue)]">
            Política de Cookies
          </Link>
        </p>

        <DialogFooter className="flex-wrap gap-2">
          <Button
            variant="outline"
            onClick={() => {
              recusarOpcionais();
              fechar();
            }}
          >
            Recusar opcionais
          </Button>
          <Button
            variant="outline"
            onClick={() => {
              aceitarTodos();
              fechar();
            }}
          >
            Aceitar todos
          </Button>
          <Button
            onClick={() => {
              salvarPreferencias(analiticos);
              fechar();
            }}
          >
            Salvar minhas preferências
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
