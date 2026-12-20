"use client";

import { useActionState, useState } from "react";
import { CalendarClock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import {
  PERIODICIDADE_MINIMA_DIAS,
  PERIODICIDADE_MAXIMA_DIAS,
} from "@/lib/validacao-imovel/configuracao";
import {
  salvarConfiguracaoValidacaoImoveis,
  type ConfiguracaoValidacaoImoveis,
} from "@/app/app/configuracoes/validacao-imoveis-actions";

// Fase 145 — configuração de validação periódica de imóveis. Campo
// numérico + slider complementar representam O MESMO valor (nunca dois
// estados que podem divergir): um `useState` só, os dois controles leem
// e escrevem nele.
export function ValidacaoImoveisConfiguracaoForm({
  config,
}: {
  config: ConfiguracaoValidacaoImoveis;
}) {
  const [estado, formAction, pendente] = useActionState(
    salvarConfiguracaoValidacaoImoveis,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estado, "Configuração salva.");

  const [ativo, setAtivo] = useState(config.ativo);
  const [periodicidade, setPeriodicidade] = useState(config.periodicidadeDias);
  const [lembreteAtivo, setLembreteAtivo] = useState(config.lembreteAtivo);
  const [lembretePrazo, setLembretePrazo] = useState(config.lembretePrazoDias);

  return (
    <section className="min-w-0 space-y-4">
      <CabecalhoSecao icone={CalendarClock} titulo="Validação de imóveis" tom="azul" />
      <Card>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Peça periodicamente aos proprietários que confirmem ou atualizem as informações dos
            seus imóveis. Nenhuma alteração proposta por eles muda o anúncio sozinha — sempre
            passa por aprovação da sua equipe.
          </p>

          <form action={formAction} className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="propertyValidationEnabled">Ativar validação automática</Label>
                <p className="text-xs text-muted-foreground">
                  Desligada por padrão. Com ela ligada, os imóveis elegíveis entram
                  automaticamente na fila de envio, respeitando a periodicidade abaixo.
                </p>
              </div>
              <Switch
                id="propertyValidationEnabled"
                name="propertyValidationEnabled"
                checked={ativo}
                onCheckedChange={setAtivo}
              />
            </div>

            <div className="space-y-2 sm:max-w-md">
              <Label htmlFor="propertyValidationIntervalDays">
                Periodicidade: a cada {periodicidade} dias
              </Label>
              <div className="flex items-center gap-3">
                <Slider
                  min={PERIODICIDADE_MINIMA_DIAS}
                  max={PERIODICIDADE_MAXIMA_DIAS}
                  step={1}
                  value={[periodicidade]}
                  onValueChange={(valor) =>
                    setPeriodicidade(Array.isArray(valor) ? valor[0] : valor)
                  }
                  className="flex-1"
                />
                <Input
                  id="propertyValidationIntervalDays"
                  name="propertyValidationIntervalDays"
                  type="number"
                  inputMode="numeric"
                  min={PERIODICIDADE_MINIMA_DIAS}
                  max={PERIODICIDADE_MAXIMA_DIAS}
                  value={periodicidade}
                  onChange={(e) => {
                    const valor = Number(e.target.value);
                    if (Number.isFinite(valor)) setPeriodicidade(valor);
                  }}
                  className="w-20 shrink-0"
                />
              </div>
              <p className="text-xs text-muted-foreground">
                Entre {PERIODICIDADE_MINIMA_DIAS} e {PERIODICIDADE_MAXIMA_DIAS} dias — qualquer
                valor inteiro no intervalo, não apenas múltiplos redondos.
              </p>
            </div>

            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="propertyValidationReminderEnabled">Enviar lembrete</Label>
                <p className="text-xs text-muted-foreground">
                  Reforça o e-mail quando o proprietário ainda não respondeu.
                </p>
              </div>
              <Switch
                id="propertyValidationReminderEnabled"
                name="propertyValidationReminderEnabled"
                checked={lembreteAtivo}
                onCheckedChange={setLembreteAtivo}
              />
            </div>

            <input type="hidden" name="propertyValidationReminderDays" value={lembretePrazo} />
            {lembreteAtivo && (
              <div
                className="flex items-center gap-2 pl-1"
                role="radiogroup"
                aria-label="Prazo do lembrete"
              >
                {[7, 15].map((dias) => (
                  <button
                    key={dias}
                    type="button"
                    role="radio"
                    aria-checked={lembretePrazo === dias}
                    onClick={() => setLembretePrazo(dias)}
                    className={
                      lembretePrazo === dias
                        ? "rounded-full border border-blue-600 bg-blue-50 px-3 py-1 text-sm font-medium text-blue-700"
                        : "rounded-full border border-slate-200 px-3 py-1 text-sm text-slate-600 hover:border-slate-300"
                    }
                  >
                    {dias} dias antes
                  </button>
                ))}
              </div>
            )}

            {estado.message && (
              <Alert variant={estado.success ? "default" : "destructive"}>
                <AlertDescription>{estado.message}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" disabled={pendente}>
              {pendente ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
