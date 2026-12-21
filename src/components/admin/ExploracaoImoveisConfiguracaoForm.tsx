"use client";

import { useActionState, useState } from "react";
import { Compass } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Checkbox } from "@/components/ui/checkbox";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Card, CardContent } from "@/components/ui/card";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { salvarConfiguracaoExploracaoImoveis } from "@/app/app/configuracoes/exploracao-imoveis-actions";
import {
  CATEGORIAS_EXPLORACAO_ROTULO,
  type CategoriaExploracao,
  type ConfiguracaoExploracaoImoveis,
} from "@/lib/exploracao-imoveis-config";

// Fase 146 — mesma categoria "nasce desligada" de Validação de imóveis
// (Fase 145): uma Property anterior a esta fase não sabe que a seção
// existe, então ativar o código não pode, sozinho, mudar o site já
// publicado de ninguém.
export function ExploracaoImoveisConfiguracaoForm({
  config,
}: {
  config: ConfiguracaoExploracaoImoveis;
}) {
  const [estado, formAction, pendente] = useActionState(
    salvarConfiguracaoExploracaoImoveis,
    ESTADO_INICIAL_ACAO
  );
  useActionToast(estado, "Configuração salva.");

  const [ativo, setAtivo] = useState(config.ativo);
  const [categorias, setCategorias] = useState<Set<CategoriaExploracao>>(
    () => new Set(config.categorias)
  );

  function alternar(categoria: CategoriaExploracao, marcado: boolean) {
    setCategorias((atual) => {
      const novo = new Set(atual);
      if (marcado) novo.add(categoria);
      else novo.delete(categoria);
      return novo;
    });
  }

  const nenhumaCategoria = ativo && categorias.size === 0;

  return (
    <section className="min-w-0 space-y-4">
      <CabecalhoSecao icone={Compass} titulo="Exploração de imóveis" tom="azul" />
      <Card>
        <CardContent className="space-y-5">
          <p className="text-sm text-muted-foreground">
            Permite que os visitantes encontrem imóveis rapidamente por meio de atalhos de
            pesquisa, na página inicial do site público.
          </p>

          <form action={formAction} className="space-y-5">
            <div className="flex items-center justify-between gap-4 rounded-lg border p-3">
              <div>
                <Label htmlFor="exploreImoveisEnabled">
                  Exibir exploração de imóveis no site público
                </Label>
                <p className="text-xs text-muted-foreground">
                  Desligada por padrão. Com ela ligada, a seção aparece na Home com as categorias
                  marcadas abaixo.
                </p>
              </div>
              <Switch
                id="exploreImoveisEnabled"
                name="exploreImoveisEnabled"
                checked={ativo}
                onCheckedChange={setAtivo}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-medium">Categorias disponíveis</p>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {(Object.keys(CATEGORIAS_EXPLORACAO_ROTULO) as CategoriaExploracao[]).map((categoria) => (
                  <label
                    key={categoria}
                    htmlFor={`exploreImoveisCategorias-${categoria}`}
                    className="flex items-center gap-2 rounded-lg border p-3 text-sm"
                  >
                    <Checkbox
                      id={`exploreImoveisCategorias-${categoria}`}
                      name="exploreImoveisCategorias"
                      value={categoria}
                      checked={categorias.has(categoria)}
                      onCheckedChange={(marcado) => alternar(categoria, marcado === true)}
                    />
                    {CATEGORIAS_EXPLORACAO_ROTULO[categoria]}
                  </label>
                ))}
              </div>
              <p className="text-xs text-muted-foreground">
                A imobiliária pode habilitar uma, duas, três ou todas as categorias. Com a
                exploração ativada, ao menos uma precisa estar marcada.
              </p>
            </div>

            {nenhumaCategoria && (
              <Alert variant="destructive">
                <AlertDescription>
                  Selecione ao menos uma categoria para exibir no site público.
                </AlertDescription>
              </Alert>
            )}

            {estado.message && (
              <Alert variant={estado.success ? "default" : "destructive"}>
                <AlertDescription>{estado.message}</AlertDescription>
              </Alert>
            )}

            <Button type="submit" disabled={pendente || nenhumaCategoria}>
              {pendente ? "Salvando..." : "Salvar"}
            </Button>
          </form>
        </CardContent>
      </Card>
    </section>
  );
}
