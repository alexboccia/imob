"use client";

import { useActionState, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import type { PropertyPurpose } from "@/generated/prisma/client";
import { salvarPreferenciaPessoa } from "@/app/app/clientes/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";
import { useActionToast } from "@/lib/use-action-toast";
import { SeletorCaracteristicas } from "@/components/admin/SeletorCaracteristicas";
import { SeletorTags } from "@/components/admin/SeletorTags";
import { CampoMoeda } from "@/components/admin/CampoMoeda";
import { ErroCampo } from "@/components/admin/ErroCampo";
import { EstadoVazio } from "@/components/admin/ui/EstadoVazio";
import { CabecalhoSecao } from "@/components/admin/ui/CabecalhoSecao";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

type PreferenciaValores = {
  // PropertyPurpose (não só "SALE"|"RENT") porque é o tipo real da coluna
  // no banco — SALE_AND_RENT nunca é gravado por esta action (a
  // validação Zod só aceita SALE/RENT), mas o campo do banco continua
  // sendo o enum completo. defaultValue do <Select> abaixo só reconhece
  // "SALE"/"RENT" como opção; qualquer outro valor fica sem seleção.
  transactionType: PropertyPurpose | null;
  propertyTypes: string[];
  cities: string[];
  neighborhoods: string[];
  minPrice: string | null;
  maxPrice: string | null;
  minBedrooms: number | null;
  minBathrooms: number | null;
  minParkingSpots: number | null;
  minArea: number | null;
  maxArea: number | null;
  desiredPropertyFeatures: string[];
  desiredCondoFeatures: string[];
  notes: string | null;
};

export function PreferenciaImovelForm({
  pessoaId,
  existe,
  valoresIniciais,
  opcoesTiposResidencial,
  opcoesTiposComercial,
  opcoesCaracteristicasImovel,
  opcoesCaracteristicasCondominio,
  sugestoesCidades,
  sugestoesBairros,
}: {
  pessoaId: string;
  existe: boolean;
  valoresIniciais?: PreferenciaValores;
  opcoesTiposResidencial: string[];
  opcoesTiposComercial: string[];
  opcoesCaracteristicasImovel: string[];
  opcoesCaracteristicasCondominio: string[];
  sugestoesCidades: string[];
  sugestoesBairros: string[];
}) {
  const [mostrarFormulario, setMostrarFormulario] = useState(existe);
  const acao = salvarPreferenciaPessoa.bind(null, pessoaId);
  const [estado, formAction, pendente] = useActionState(acao, ESTADO_INICIAL_ACAO);
  useActionToast(estado, "Preferência salva.");
  const v = valoresIniciais;

  // Fase 101 — achado: minPrice/maxPrice são UM campo só, reaproveitado
  // para venda e aluguel (ao contrário de Property, que tem price e
  // rentPrice separados) — porque uma preferência representa só UMA
  // finalidade por vez (Comprar OU Alugar, nunca as duas). Trocar a
  // finalidade NUNCA limpa o valor já digitado (decisão deliberada: o
  // servidor não apaga dado que o corretor não pediu para apagar), mas
  // sem isto o rótulo continuava dizendo só "Faixa de preço (R$)" dos
  // dois lados — um corretor trocando de "Comprar" pra "Alugar" via um
  // cliente existente via o número de venda (ex: 500000) parado ali,
  // sem nenhum sinal de que aquele número já deixou de ser um preço de
  // venda e passaria a ser lido como aluguel MENSAL se salvo assim.
  // Nenhuma lógica de persistência muda: é só o texto reagindo à
  // finalidade JÁ selecionada na tela, antes de salvar.
  const [transactionType, setTransactionType] = useState(v?.transactionType ?? "");
  const legendaFaixaPreco =
    transactionType === "SALE"
      ? "Faixa de preço de venda (R$)"
      : transactionType === "RENT"
        ? "Faixa de aluguel mensal (R$)"
        : "Faixa de preço (R$)";

  if (!mostrarFormulario) {
    return (
      <EstadoVazio
        icone={SlidersHorizontal}
        titulo="Nenhuma preferência de imóvel cadastrada"
        descricao="Registre finalidade, localização, faixa de preço e outros critérios para recomendar imóveis compatíveis a este cliente."
        acao={
          <Button
            type="button"
            variant="outline"
            onClick={() => setMostrarFormulario(true)}
          >
            Adicionar preferências
          </Button>
        }
      />
    );
  }

  return (
    <form action={formAction} className="space-y-5">
      {estado.message && !estado.success && (
        <Alert variant="destructive">
          <AlertDescription>{estado.message}</AlertDescription>
        </Alert>
      )}

      {/* Redesenho da ficha do cliente (autorização "aba Preferências") —
          o formulário continua sendo UM form/UMA action só (nenhum campo,
          validação ou comportamento de salvamento mudou): a reorganização
          é só visual, em seções A-F com cabeçalho próprio e grade de 2
          colunas em desktop / 1 em mobile, no lugar da lista única de
          campos empilhados que existia antes. */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-x-8 gap-y-6">
      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Finalidade e tipo" />
        {/* Sem max-w aqui: era o único campo deste formulário preso a uma
            largura estreita (max-w-xs) enquanto todos os outros (campo de
            busca de Tipo de imóvel, Cidades/Bairros, valores, etc.) ocupam
            a largura total do container. */}
        <div className="space-y-1.5">
          <Label htmlFor="transactionType">Finalidade</Label>
          <Select
            name="transactionType"
            value={transactionType}
            onValueChange={(valor) => setTransactionType(String(valor ?? ""))}
          >
            <SelectTrigger id="transactionType" className="w-full">
              {/* Mesmo achado de "Estágio no funil"/"Registrar nova
                  interação": sem children, o trigger mostrava o valor
                  cru do enum ("SALE") em vez do rótulo ("Comprar") —
                  aqui como função (Client Component controlado), já que
                  o valor muda em tempo real pelo próprio estado local. */}
              <SelectValue placeholder="Qualquer">
                {(valor) =>
                  valor === "SALE" ? "Comprar" : valor === "RENT" ? "Alugar" : "Qualquer"
                }
              </SelectValue>
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="SALE">Comprar</SelectItem>
              <SelectItem value="RENT">Alugar</SelectItem>
            </SelectContent>
          </Select>
          <ErroCampo erros={estado.fieldErrors?.transactionType} />
        </div>

        <div>
          <SeletorCaracteristicas
            nome="propertyTypes"
            titulo="Tipo de imóvel"
            opcoes={[...opcoesTiposResidencial, ...opcoesTiposComercial]}
            selecionadas={v?.propertyTypes ?? []}
          />
          <ErroCampo erros={estado.fieldErrors?.propertyTypes} />
        </div>
      </section>

      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Localização" />
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <SeletorTags
              nome="cities"
              titulo="Cidades"
              sugestoes={sugestoesCidades}
              valoresIniciais={v?.cities ?? []}
              placeholder="Ex: São Paulo"
            />
            <ErroCampo erros={estado.fieldErrors?.cities} />
          </div>
          <div>
            <SeletorTags
              nome="neighborhoods"
              titulo="Bairros"
              sugestoes={sugestoesBairros}
              valoresIniciais={v?.neighborhoods ?? []}
              placeholder="Ex: Vila Mariana"
            />
            <ErroCampo erros={estado.fieldErrors?.neighborhoods} />
          </div>
        </div>
      </section>

      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Orçamento" />
        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm font-medium mb-2">{legendaFaixaPreco}</legend>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="minPrice" className="text-xs text-muted-foreground">
                Mínimo
              </Label>
              <CampoMoeda
                id="minPrice"
                name="minPrice"
                defaultValue={v?.minPrice ?? null}
                className="w-full border rounded-md px-3 py-2"
              />
              <ErroCampo erros={estado.fieldErrors?.minPrice} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maxPrice" className="text-xs text-muted-foreground">
                Máximo
              </Label>
              <CampoMoeda
                id="maxPrice"
                name="maxPrice"
                defaultValue={v?.maxPrice ?? null}
                className="w-full border rounded-md px-3 py-2"
              />
              <ErroCampo erros={estado.fieldErrors?.maxPrice} />
            </div>
          </div>
        </fieldset>
      </section>

      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Características do imóvel" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="space-y-1.5">
            <Label htmlFor="minBedrooms">Quartos (mínimo)</Label>
            <Input
              id="minBedrooms"
              name="minBedrooms"
              type="number"
              min={0}
              defaultValue={v?.minBedrooms ?? ""}
            />
            <ErroCampo erros={estado.fieldErrors?.minBedrooms} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="minBathrooms">Banheiros (mínimo)</Label>
            <Input
              id="minBathrooms"
              name="minBathrooms"
              type="number"
              min={0}
              defaultValue={v?.minBathrooms ?? ""}
            />
            <ErroCampo erros={estado.fieldErrors?.minBathrooms} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="minParkingSpots">Vagas (mínimo)</Label>
            <Input
              id="minParkingSpots"
              name="minParkingSpots"
              type="number"
              min={0}
              defaultValue={v?.minParkingSpots ?? ""}
            />
            <ErroCampo erros={estado.fieldErrors?.minParkingSpots} />
          </div>
        </div>

        <fieldset className="border-0 p-0 m-0">
          <legend className="text-sm font-medium mb-2">Área privativa (m²)</legend>
          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <Label htmlFor="minArea" className="text-xs text-muted-foreground">
                Mínima
              </Label>
              <Input
                id="minArea"
                name="minArea"
                type="number"
                step="0.01"
                min={0}
                defaultValue={v?.minArea ?? ""}
              />
              <ErroCampo erros={estado.fieldErrors?.minArea} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="maxArea" className="text-xs text-muted-foreground">
                Máxima
              </Label>
              <Input
                id="maxArea"
                name="maxArea"
                type="number"
                step="0.01"
                min={0}
                defaultValue={v?.maxArea ?? ""}
              />
              <ErroCampo erros={estado.fieldErrors?.maxArea} />
            </div>
          </div>
        </fieldset>

        <div>
          <SeletorCaracteristicas
            nome="desiredPropertyFeatures"
            titulo="Características desejadas do imóvel"
            opcoes={opcoesCaracteristicasImovel}
            selecionadas={v?.desiredPropertyFeatures ?? []}
          />
          <ErroCampo erros={estado.fieldErrors?.desiredPropertyFeatures} />
        </div>
      </section>

      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Características do condomínio" />
        <div>
          <SeletorCaracteristicas
            nome="desiredCondoFeatures"
            titulo="Características desejadas do condomínio"
            opcoes={opcoesCaracteristicasCondominio}
            selecionadas={v?.desiredCondoFeatures ?? []}
          />
          <ErroCampo erros={estado.fieldErrors?.desiredCondoFeatures} />
        </div>
      </section>

      <section className="space-y-4">
        <CabecalhoSecao nivel={3} titulo="Observações" />
        <div className="space-y-1.5">
          <Label htmlFor="notes">Observações</Label>
          <Textarea
            id="notes"
            name="notes"
            rows={3}
            defaultValue={v?.notes ?? ""}
            placeholder="Ex: Prefere andar alto e condomínio com lazer."
          />
          <ErroCampo erros={estado.fieldErrors?.notes} />
        </div>
      </section>
      </div>

      <Button type="submit" disabled={pendente}>
        {pendente ? "Salvando..." : "Salvar preferências"}
      </Button>
    </form>
  );
}
