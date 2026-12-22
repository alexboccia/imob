"use client";

import { useActionState, useId, useState } from "react";
import { Switch } from "@/components/ui/switch";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { salvarIntegracao } from "@/app/app/configuracoes/integracoes-actions";
import type {
  IntegracaoOrganizacao,
  EstadoSalvarIntegracao,
} from "@/app/app/configuracoes/integracoes-actions";
import type { ProvedorIntegracao } from "@/lib/integracoes/provedores";

export function LinhaIntegracao({
  provedor,
  config,
}: {
  provedor: ProvedorIntegracao;
  config: IntegracaoOrganizacao;
}) {
  const [estado, formAction, pendente] = useActionState<EstadoSalvarIntegracao, FormData>(
    salvarIntegracao,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estado, "Integração salva.");

  const [enabled, setEnabled] = useState(config.enabled);
  const [autoPublish, setAutoPublish] = useState(config.autoPublish);
  const [confirmarRotacao, setConfirmarRotacao] = useState(false);
  const [copiado, setCopiado] = useState(false);
  const [erroCopiar, setErroCopiar] = useState<string | null>(null);
  const idBase = useId();

  async function copiarUrlFeed() {
    if (!estado.urlFeedGerada) return;
    setErroCopiar(null);
    try {
      await navigator.clipboard.writeText(estado.urlFeedGerada);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    } catch {
      setErroCopiar("Não foi possível copiar automaticamente — selecione o texto e copie manualmente.");
    }
  }

  const semFormato = provedor.formato === null;

  return (
    <div className="min-w-0 space-y-4 rounded-lg border p-4">
      <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex min-w-0 flex-wrap items-center gap-2">
            <h3 className="min-w-0 break-words font-medium">{provedor.nome}</h3>
            {semFormato && <Badge variant="outline">Aguardando homologação</Badge>}
            {provedor.exigeParceria && (
              <Badge variant="outline">Gratuito somente para parceiros aprovados</Badge>
            )}
          </div>
          <p className="mt-1 max-w-prose text-xs text-muted-foreground">{provedor.observacao}</p>
          <a
            href={provedor.documentacao}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-1 inline-block text-xs text-link hover:underline"
          >
            Ver documentação do portal
          </a>
        </div>
        <Switch
          checked={enabled}
          onCheckedChange={setEnabled}
          disabled={semFormato}
          aria-label={`Habilitar ${provedor.nome}`}
        />
      </div>

      <form action={formAction} className="min-w-0 space-y-3">
        <input type="hidden" name="provider" value={provedor.id} />
        <input type="hidden" name="enabled" value={enabled ? "on" : ""} />
        <input type="hidden" name="autoPublish" value={autoPublish ? "on" : ""} />
        <input type="hidden" name="rotacionarToken" value={confirmarRotacao ? "on" : ""} />

        <div className="flex items-center justify-between gap-4 rounded-md bg-secondary/40 p-3">
          <div>
            <Label htmlFor={`${idBase}-auto`}>Publicação automática</Label>
            <p className="text-xs text-muted-foreground">
              Ligado: todo imóvel elegível entra no feed sozinho. Desligado: só os imóveis
              selecionados manualmente na aba &quot;Divulgação&quot; do cadastro.
            </p>
          </div>
          <Switch
            id={`${idBase}-auto`}
            checked={autoPublish}
            onCheckedChange={setAutoPublish}
            disabled={semFormato}
          />
        </div>

        {provedor.formato === "CRECI_XML" && (
          <div className="space-y-1">
            <Label htmlFor={`${idBase}-creci`}>CRECI do responsável</Label>
            <Input
              id={`${idBase}-creci`}
              name="creci"
              defaultValue={config.creci ?? ""}
              placeholder="999999-F"
              disabled={semFormato}
            />
          </div>
        )}

        <div className="grid min-w-0 gap-3 sm:grid-cols-3">
          <div className="space-y-1">
            <Label htmlFor={`${idBase}-nome`}>Nome de contato</Label>
            <Input
              id={`${idBase}-nome`}
              name="contactName"
              defaultValue={config.contactName ?? ""}
              disabled={semFormato}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${idBase}-email`}>E-mail de contato</Label>
            <Input
              id={`${idBase}-email`}
              name="contactEmail"
              type="email"
              defaultValue={config.contactEmail ?? ""}
              disabled={semFormato}
            />
          </div>
          <div className="space-y-1">
            <Label htmlFor={`${idBase}-telefone`}>Telefone de contato</Label>
            <Input
              id={`${idBase}-telefone`}
              name="contactPhone"
              defaultValue={config.contactPhone ?? ""}
              disabled={semFormato}
            />
          </div>
        </div>

        {config.temToken && (
          <label className="flex items-center gap-2 text-xs text-muted-foreground">
            <input
              type="checkbox"
              checked={confirmarRotacao}
              onChange={(e) => setConfirmarRotacao(e.target.checked)}
              className="size-4"
            />
            Gerar uma nova URL de feed (a URL atual para de funcionar imediatamente)
          </label>
        )}

        <Button type="submit" disabled={pendente || semFormato} size="sm">
          {config.temToken ? "Salvar" : "Salvar e gerar URL do feed"}
        </Button>

        {/* Bloco persistente e copiável — substitui o toast como única
            forma de ver a URL recém-gerada. O toast desaparece sozinho em
            poucos segundos, sem dar tempo real de copiar um link com
            segredo; aqui ele fica na tela até a página recarregar. */}
        {estado.urlFeedGerada && (
          <div className="space-y-1.5 rounded-md border border-primary/30 bg-primary/5 p-3">
            <label htmlFor={`${idBase}-url-feed`} className="text-sm font-medium">
              Nova URL do feed — copie agora, ela não será mostrada de novo
            </label>
            <input
              id={`${idBase}-url-feed`}
              type="text"
              readOnly
              value={estado.urlFeedGerada}
              onFocus={(e) => e.target.select()}
              className="w-full rounded-lg border bg-background p-2 text-sm text-muted-foreground"
            />
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" size="sm" onClick={copiarUrlFeed}>
                Copiar link
              </Button>
              {copiado && (
                <span role="status" className="text-xs text-muted-foreground">
                  Link copiado
                </span>
              )}
            </div>
            {erroCopiar && (
              <p role="alert" className="text-sm text-destructive">
                {erroCopiar}
              </p>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
