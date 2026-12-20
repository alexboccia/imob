"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  STATUS_VALIDACAO_LABEL,
  DECISAO_VALIDACAO_LABEL,
  CAMPO_PROPOSTO_LABEL,
} from "@/lib/validacao-imovel/rotulos";
import {
  aprovarIntegralmente,
  aprovarParcialmente,
  rejeitarComJustificativa,
  confirmarSemAlteracao,
  type ResultadoRevisaoAction,
} from "@/app/app/validacao-imoveis/[id]/actions";

// Fase 145-C — tela de revisão de UMA solicitação. Decisões que mudam o
// STATUS do imóvel (vendido/alugado/indisponível/remover anúncio) só têm
// "aprovar"/"rejeitar" — não há "campo" para aprovar parcialmente. Só
// PROPOE_ALTERACAO tem a grade de comparação com checkbox por campo.
export function RevisaoValidacaoImovel({
  requestId,
  status,
  decisao,
  atual,
  propostas,
  justificativaRejeicao,
  imovelArquivado,
}: {
  requestId: string;
  status: string;
  decisao: string | null;
  atual: Record<string, number | null>;
  propostas: Record<string, unknown> | null;
  justificativaRejeicao: string | null;
  imovelArquivado: boolean;
}) {
  const router = useRouter();
  const [pendente, startTransition] = useTransition();
  const [camposSelecionados, setCamposSelecionados] = useState<Set<string>>(
    () => new Set(propostas ? Object.keys(propostas).filter((c) => c !== "observacoes") : [])
  );
  const [justificativa, setJustificativa] = useState("");
  const [conflitos, setConflitos] = useState<{ campo: string; noSnapshot: unknown; atual: unknown }[] | null>(
    null
  );

  function tratar(resultado: ResultadoRevisaoAction, mensagemSucesso: string) {
    if (!resultado.ok) {
      toast.error(resultado.erro);
      setConflitos(resultado.conflitos ?? null);
      return;
    }
    setConflitos(null);
    toast.success(mensagemSucesso);
    router.refresh();
  }

  function aprovarTudo() {
    startTransition(async () => {
      tratar(await aprovarIntegralmente(requestId), "Aprovado e aplicado ao imóvel.");
    });
  }

  function aprovarSelecionados() {
    startTransition(async () => {
      tratar(
        await aprovarParcialmente(requestId, [...camposSelecionados]),
        "Campos selecionados aplicados ao imóvel."
      );
    });
  }

  function rejeitar() {
    startTransition(async () => {
      tratar(await rejeitarComJustificativa(requestId, justificativa), "Solicitação rejeitada.");
    });
  }

  function confirmar() {
    startTransition(async () => {
      tratar(await confirmarSemAlteracao(requestId), "Confirmação registrada.");
    });
  }

  function alternarCampo(campo: string) {
    setCamposSelecionados((atual) => {
      const novo = new Set(atual);
      if (novo.has(campo)) novo.delete(campo);
      else novo.add(campo);
      return novo;
    });
  }

  const jaConcluida = status !== "AGUARDANDO_ANALISE";

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant={jaConcluida ? "secondary" : "default"}>
          {STATUS_VALIDACAO_LABEL[status] ?? status}
        </Badge>
        {decisao && <Badge variant="outline">{DECISAO_VALIDACAO_LABEL[decisao] ?? decisao}</Badge>}
      </div>

      {jaConcluida && (
        <Alert>
          <AlertDescription>
            Esta solicitação já foi concluída
            {justificativaRejeicao ? ` — justificativa: "${justificativaRejeicao}"` : "."}
          </AlertDescription>
        </Alert>
      )}

      {imovelArquivado && (
        <Alert variant="destructive">
          <AlertDescription>
            Este imóvel foi arquivado desde a solicitação. Nenhuma alteração pode ser aplicada.
          </AlertDescription>
        </Alert>
      )}

      {conflitos && conflitos.length > 0 && (
        <Alert variant="destructive">
          <AlertDescription>
            O imóvel foi editado manualmente desde esta solicitação nos campos:{" "}
            {conflitos.map((c) => CAMPO_PROPOSTO_LABEL[c.campo] ?? c.campo).join(", ")}. Revise os
            valores atuais antes de aprovar novamente.
          </AlertDescription>
        </Alert>
      )}

      {decisao === "PROPOE_ALTERACAO" && propostas && (
        <Card>
          <CardContent className="space-y-3">
            <p className="text-sm font-medium">Comparação entre informações atuais e propostas</p>
            <div className="divide-y rounded-lg border">
              <div className="grid grid-cols-[auto_1fr_1fr_1fr] gap-2 bg-muted/40 px-3 py-2 text-xs font-medium text-muted-foreground">
                <span />
                <span>Campo</span>
                <span>Valor anterior</span>
                <span>Proposta do proprietário</span>
              </div>
              {Object.entries(propostas)
                .filter(([campo]) => campo !== "observacoes")
                .map(([campo, valor]) => {
                  const valorAtual = atual[campo] ?? null;
                  const mudou = valorAtual !== valor;
                  return (
                    <div
                      key={campo}
                      className="grid grid-cols-[auto_1fr_1fr_1fr] items-center gap-2 px-3 py-2 text-sm"
                    >
                      <input
                        type="checkbox"
                        checked={camposSelecionados.has(campo)}
                        onChange={() => alternarCampo(campo)}
                        disabled={jaConcluida || imovelArquivado}
                        aria-label={`Selecionar ${CAMPO_PROPOSTO_LABEL[campo] ?? campo}`}
                      />
                      <span>{CAMPO_PROPOSTO_LABEL[campo] ?? campo}</span>
                      <span className="text-muted-foreground">{String(valorAtual ?? "—")}</span>
                      <span className={mudou ? "font-semibold text-blue-700" : ""}>
                        {String(valor)}
                      </span>
                    </div>
                  );
                })}
              {typeof propostas.observacoes === "string" && propostas.observacoes && (
                <div className="px-3 py-2 text-sm">
                  <span className="font-medium">Observações: </span>
                  {propostas.observacoes}
                </div>
              )}
            </div>
          </CardContent>
        </Card>
      )}

      {!jaConcluida && !imovelArquivado && (
        <Card>
          <CardContent className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {decisao === "CONFIRMA_TUDO" && (
                <Button onClick={confirmar} disabled={pendente}>
                  Confirmar sem alteração
                </Button>
              )}
              {decisao === "PROPOE_ALTERACAO" && (
                <>
                  <Button onClick={aprovarTudo} disabled={pendente}>
                    Aprovar tudo
                  </Button>
                  <Button
                    variant="outline"
                    onClick={aprovarSelecionados}
                    disabled={pendente || camposSelecionados.size === 0}
                  >
                    Aprovar campos selecionados
                  </Button>
                </>
              )}
              {decisao &&
                ["VENDIDO", "ALUGADO", "INDISPONIVEL", "REMOVER_ANUNCIO"].includes(decisao) && (
                  <Button onClick={aprovarTudo} disabled={pendente}>
                    Aprovar e aplicar
                  </Button>
                )}
            </div>

            <div className="space-y-2 border-t pt-4">
              <Label htmlFor="justificativaRejeicao">Rejeitar com justificativa</Label>
              <Textarea
                id="justificativaRejeicao"
                value={justificativa}
                onChange={(e) => setJustificativa(e.target.value)}
                placeholder="Explique por que esta resposta está sendo rejeitada."
              />
              <Button
                variant="destructive"
                onClick={rejeitar}
                disabled={pendente || !justificativa.trim()}
              >
                Rejeitar
              </Button>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
