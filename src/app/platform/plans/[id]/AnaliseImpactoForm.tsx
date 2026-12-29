"use client";

import { useActionState, useState } from "react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { reaisDeCentavos } from "@/lib/plan-schema";
import { useActionToast } from "@/lib/use-action-toast";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import {
  analisarImpacto,
  congelarPrecoEAtualizarCatalogo,
  aplicarPrecoAOrganizacoesSelecionadas,
  type EstadoAnaliseImpacto,
} from "./impacto-actions";

const ESTADO_INICIAL_ANALISE: EstadoAnaliseImpacto = { success: false };

// Fase 152.4 — formulário único: "Analisar impacto" nunca escreve nada
// (ver analisarImpacto). As 2 ações de aplicação ficam desabilitadas
// até uma análise ter sido rodada com o MESMO preço, pra nunca aplicar
// um número que o operador não viu antes confirmado na tela.
export function AnaliseImpactoForm({
  planId,
  precoAtualCents,
  organizacoes,
}: {
  planId: string;
  precoAtualCents: number | null;
  organizacoes: { id: string; name: string }[];
}) {
  const [estadoAnalise, analisarAction, analisando] = useActionState(
    analisarImpacto.bind(null, planId),
    ESTADO_INICIAL_ANALISE
  );
  const [estadoCongelar, congelarAction, congelando] = useActionState(
    congelarPrecoEAtualizarCatalogo.bind(null, planId),
    ESTADO_INICIAL_ACAO
  );
  const [estadoSelecionadas, aplicarSelecionadasAction, aplicandoSelecionadas] = useActionState(
    aplicarPrecoAOrganizacoesSelecionadas.bind(null, planId),
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estadoCongelar);
  useActionToast(estadoSelecionadas);

  const [novoPreco, setNovoPreco] = useState(precoAtualCents != null ? reaisDeCentavos(precoAtualCents) : "");
  const [organizacoesSelecionadas, setOrganizacoesSelecionadas] = useState<string[]>([]);

  const jaAnalisado = estadoAnalise.success && estadoAnalise.impactoPreco != null;

  return (
    <div className="space-y-4">
      <form action={analisarAction} className="space-y-3">
        <div className="flex flex-wrap items-end gap-3">
          <div>
            <label className="block text-xs text-muted-foreground mb-1">Novo preço mensal (R$)</label>
            <input
              name="novoPrecoCentsRaw"
              value={novoPreco}
              onChange={(e) => setNovoPreco(e.target.value)}
              className="h-9 w-32 rounded-lg border border-input bg-transparent px-2.5 text-sm"
            />
          </div>
          <Button type="submit" variant="outline" disabled={analisando}>
            {analisando ? "Analisando..." : "Analisar impacto"}
          </Button>
        </div>
        {estadoAnalise.message && !estadoAnalise.success && (
          <p className="text-sm text-destructive">{estadoAnalise.message}</p>
        )}
      </form>

      {jaAnalisado && estadoAnalise.impactoPreco && (
        <div className="rounded-md border p-4 space-y-3">
          <p className="text-sm font-medium">Análise de impacto (projeção, nenhuma cobrança real)</p>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 text-sm">
            <div>
              <p className="text-xs text-muted-foreground">Sem override (afetadas)</p>
              <p className="font-semibold">{estadoAnalise.impactoPreco.organizacoesComAssinaturaAtivaSemOverride}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">Com override (protegidas)</p>
              <p className="font-semibold">{estadoAnalise.impactoPreco.organizacoesComAssinaturaAtivaComOverride}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">MRR atual</p>
              <p className="font-semibold">R$ {reaisDeCentavos(estadoAnalise.impactoPreco.mrrAtualCents)}</p>
            </div>
            <div>
              <p className="text-xs text-muted-foreground">MRR projetado</p>
              <p className="font-semibold">
                R$ {reaisDeCentavos(estadoAnalise.impactoPreco.mrrProjetadoCents)}{" "}
                <span className={estadoAnalise.impactoPreco.diferencaCents >= 0 ? "text-green-600" : "text-destructive"}>
                  ({estadoAnalise.impactoPreco.diferencaCents >= 0 ? "+" : ""}
                  R$ {reaisDeCentavos(estadoAnalise.impactoPreco.diferencaCents)})
                </span>
              </p>
            </div>
          </div>

          {estadoAnalise.impactoLimites?.map((imp) => (
            <div key={imp.feature} className="text-sm">
              <p className="text-xs text-muted-foreground">Organizações acima do novo limite de {imp.feature}</p>
              {imp.organizacoesAcimaDoNovoLimite.length === 0 ? (
                <p className="text-green-600">Nenhuma organização ficaria acima do novo limite.</p>
              ) : (
                <ul className="list-disc pl-5">
                  {imp.organizacoesAcimaDoNovoLimite.map((o) => (
                    <li key={o.id}>
                      {o.name} — uso atual {o.uso} (novo limite {o.limiteAtual})
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ))}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 pt-2 border-t">
            <form action={congelarAction} className="space-y-2">
              <input type="hidden" name="novoPrecoCentsRaw" value={novoPreco} />
              <p className="text-xs text-muted-foreground">
                Manter o preço atual para as {estadoAnalise.impactoPreco.organizacoesComAssinaturaAtivaSemOverride}{" "}
                organizações sem override — só novas contratações pagam o preço novo.
              </p>
              <Button type="submit" size="sm" disabled={congelando}>
                {congelando ? "Aplicando..." : "Preservar preço atual e atualizar catálogo"}
              </Button>
            </form>

            <form action={aplicarSelecionadasAction} className="space-y-2">
              <input type="hidden" name="novoPrecoCentsRaw" value={novoPreco} />
              <p className="text-xs text-muted-foreground">Ou aplicar só às organizações selecionadas abaixo:</p>
              <div className="max-h-32 overflow-y-auto rounded-md border p-2 space-y-1">
                {organizacoes.map((org) => (
                  <label key={org.id} className="flex items-center gap-2 text-xs">
                    <input
                      type="checkbox"
                      name="organizationIds"
                      value={org.id}
                      checked={organizacoesSelecionadas.includes(org.id)}
                      onChange={(e) =>
                        setOrganizacoesSelecionadas((prev) =>
                          e.target.checked ? [...prev, org.id] : prev.filter((id) => id !== org.id)
                        )
                      }
                    />
                    {org.name}
                  </label>
                ))}
                {organizacoes.length === 0 && <p className="text-xs text-muted-foreground">Nenhuma organização.</p>}
              </div>
              <Button type="submit" size="sm" variant="outline" disabled={aplicandoSelecionadas || organizacoesSelecionadas.length === 0}>
                {aplicandoSelecionadas ? "Aplicando..." : `Aplicar a ${organizacoesSelecionadas.length} selecionada${organizacoesSelecionadas.length === 1 ? "" : "s"}`}
              </Button>
            </form>
          </div>

          {estadoAnalise.impactoPreco.organizacoesComCondicaoDiferenciada.length > 0 && (
            <div className="pt-2 border-t">
              <p className="text-xs text-muted-foreground mb-1">Organizações com condição comercial diferenciada (override):</p>
              <div className="flex flex-wrap gap-1">
                {estadoAnalise.impactoPreco.organizacoesComCondicaoDiferenciada.map((o) => (
                  <Badge key={o.id} variant="outline">
                    {o.name}: R$ {o.precoOverrideCents != null ? reaisDeCentavos(o.precoOverrideCents) : "—"}
                  </Badge>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
