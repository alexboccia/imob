"use client";

import { useActionState, useState } from "react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { visualizarTarefaLimpeza, processarTarefaLimpeza } from "./actions";
import type { RelatorioDryRun } from "@/lib/storage-cleanup";

type TarefaProps = {
  id: string;
  organizationSlug: string;
  prefix: string;
  status: "PENDENTE" | "EM_PROCESSAMENTO" | "CONCLUIDA" | "FALHOU";
  requestedAt: string;
  eligibleAt: string;
  attempts: number;
  lastError: string | null;
};

export function TarefaLimpezaCard({ tarefa }: { tarefa: TarefaProps }) {
  const [relatorio, setRelatorio] = useState<RelatorioDryRun | null>(null);
  const [carregandoDryRun, setCarregandoDryRun] = useState(false);
  const [erroDryRun, setErroDryRun] = useState<string | null>(null);
  const [confirmacao, setConfirmacao] = useState("");

  const processarComId = processarTarefaLimpeza.bind(null, tarefa.id);
  const [estado, formAction, pendente] = useActionState(processarComId, ESTADO_INICIAL_ACAO);

  async function executarDryRun() {
    setCarregandoDryRun(true);
    setErroDryRun(null);
    const resultado = await visualizarTarefaLimpeza(tarefa.id);
    setCarregandoDryRun(false);
    if (resultado.ok) setRelatorio(resultado.relatorio);
    else setErroDryRun(resultado.erro);
  }

  const elegivelAgora = new Date(tarefa.eligibleAt) <= new Date();
  const podeProcessar = elegivelAgora && tarefa.status !== "CONCLUIDA";

  return (
    <Card>
      <CardContent className="space-y-3">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-medium">{tarefa.organizationSlug}</p>
            <p className="text-xs text-muted-foreground font-mono">{tarefa.prefix}</p>
          </div>
          <span className="text-xs rounded-full px-2 py-0.5 bg-muted">{tarefa.status}</span>
        </div>

        <p className="text-xs text-muted-foreground">
          Solicitada em {new Date(tarefa.requestedAt).toLocaleDateString("pt-BR")} — elegível para
          processamento a partir de {new Date(tarefa.eligibleAt).toLocaleDateString("pt-BR")}
          {!elegivelAgora && " (ainda não liberada — retenção de 30 dias)"}.
          {tarefa.attempts > 0 && ` Tentativas anteriores: ${tarefa.attempts}.`}
        </p>

        {tarefa.lastError && (
          <p className="text-xs text-destructive">Último erro: {tarefa.lastError}</p>
        )}

        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="sm" disabled={carregandoDryRun} onClick={executarDryRun}>
            {carregandoDryRun ? "Consultando..." : "Pré-visualizar (dry-run)"}
          </Button>
        </div>

        {erroDryRun && <p className="text-xs text-destructive">{erroDryRun}</p>}
        {relatorio && (
          <p className="text-xs text-muted-foreground">
            {relatorio.totalObjetos} objeto(s) encontrados sob este prefixo
            {relatorio.totalObjetos > 0 &&
              `, aproximadamente ${(relatorio.tamanhoTotalBytes / 1_000_000).toFixed(2)} MB`}
            . Nenhum arquivo foi apagado por esta consulta.
          </p>
        )}

        {podeProcessar && (
          <form action={formAction} className="space-y-2 border-t pt-3">
            <p className="text-xs text-muted-foreground">
              Para apagar definitivamente estes objetos, digite{" "}
              <span className="font-mono font-medium">{tarefa.organizationSlug}</span> para confirmar.
              Esta ação não pode ser desfeita.
            </p>
            <div className="flex items-center gap-2">
              <input
                name="confirmacao"
                value={confirmacao}
                onChange={(e) => setConfirmacao(e.target.value)}
                placeholder={tarefa.organizationSlug}
                autoComplete="off"
                className="h-8 rounded-lg border border-input bg-transparent px-2.5 text-sm flex-1 max-w-xs"
              />
              <Button
                type="submit"
                variant="destructive"
                size="sm"
                disabled={pendente || confirmacao !== tarefa.organizationSlug}
              >
                {pendente ? "Processando..." : "Apagar definitivamente"}
              </Button>
            </div>
            {estado.message && (
              <p className={estado.success ? "text-xs text-emerald-600" : "text-xs text-destructive"}>
                {estado.message}
              </p>
            )}
          </form>
        )}
      </CardContent>
    </Card>
  );
}
