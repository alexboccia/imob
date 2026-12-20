"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { formatarPreco } from "@/lib/format";
import { enviarRespostaValidacao } from "@/app/[orgSlug]/validar-imovel/[token]/actions";
import type { Decisao } from "@/lib/validacao-imovel/resposta";

// Fase 145-B — formulário público do proprietário. Reune TODOS os
// imóveis do lote numa visita só; uma decisão por imóvel, um envio só
// no final (ver o comentário de PropertyValidationBatch no schema: é o
// "controle individual de cada imóvel" dentro do "e-mail agrupado").
//
// Campos editáveis de "Preciso atualizar informações" são um
// subconjunto DELIBERADAMENTE menor do que o cadastro completo do
// imóvel (ver RELATORIO.md, pendências): preço, condomínio, IPTU,
// áreas, dormitórios/suítes/banheiros/vagas e um campo livre de
// observações — os números que mais mudam na prática, não o
// formulário inteiro de cadastro (fotos, características, endereço).

const OPCOES: { valor: Decisao; rotulo: string }[] = [
  { valor: "CONFIRMA_TUDO", rotulo: "Está tudo certo" },
  { valor: "PROPOE_ALTERACAO", rotulo: "Preciso atualizar informações" },
  { valor: "VENDIDO", rotulo: "O imóvel foi vendido" },
  { valor: "ALUGADO", rotulo: "O imóvel foi alugado" },
  { valor: "INDISPONIVEL", rotulo: "Está temporariamente indisponível" },
  { valor: "REMOVER_ANUNCIO", rotulo: "Não desejo mais anunciar" },
];

const CAMPOS_EDITAVEIS: { chave: string; rotulo: string }[] = [
  { chave: "price", rotulo: "Preço de venda (R$)" },
  { chave: "rentPrice", rotulo: "Preço de locação (R$)" },
  { chave: "condoFee", rotulo: "Condomínio (R$)" },
  { chave: "propertyTax", rotulo: "IPTU (R$)" },
  { chave: "totalArea", rotulo: "Área total (m²)" },
  { chave: "privateArea", rotulo: "Área útil (m²)" },
  { chave: "bedrooms", rotulo: "Dormitórios" },
  { chave: "suites", rotulo: "Suítes" },
  { chave: "bathrooms", rotulo: "Banheiros" },
  { chave: "parkingSpots", rotulo: "Vagas" },
];

type Imovel = {
  requestId: string;
  codigo: number;
  localizacao: string;
  snapshot: Record<string, unknown>;
};

type EstadoItem = {
  decisao: Decisao | null;
  alteracoes: Record<string, string>;
  observacoes: string;
};

export function ValidacaoImovelForm({
  organizationId,
  token,
  imoveis,
}: {
  organizationId: string;
  token: string;
  imoveis: Imovel[];
}) {
  const [estados, setEstados] = useState<Record<string, EstadoItem>>(() =>
    Object.fromEntries(
      imoveis.map((imovel) => [imovel.requestId, { decisao: null, alteracoes: {}, observacoes: "" }])
    )
  );
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  function atualizarDecisao(requestId: string, decisao: Decisao) {
    setEstados((atual) => ({ ...atual, [requestId]: { ...atual[requestId], decisao } }));
  }

  function atualizarCampo(requestId: string, chave: string, valor: string) {
    setEstados((atual) => ({
      ...atual,
      [requestId]: {
        ...atual[requestId],
        alteracoes: { ...atual[requestId].alteracoes, [chave]: valor },
      },
    }));
  }

  function atualizarObservacoes(requestId: string, valor: string) {
    setEstados((atual) => ({ ...atual, [requestId]: { ...atual[requestId], observacoes: valor } }));
  }

  const todasDecididas = imoveis.every((imovel) => estados[imovel.requestId]?.decisao !== null);

  async function enviar() {
    setEnviando(true);
    try {
      const respostas = imoveis.map((imovel) => {
        const estado = estados[imovel.requestId];
        const alteracoesPropostas: Record<string, number | string | null> = {};
        if (estado.decisao === "PROPOE_ALTERACAO") {
          for (const campo of CAMPOS_EDITAVEIS) {
            const bruto = estado.alteracoes[campo.chave];
            if (bruto !== undefined && bruto.trim() !== "") {
              const numero = Number(bruto.replace(",", "."));
              alteracoesPropostas[campo.chave] = Number.isFinite(numero) ? numero : bruto;
            }
          }
          if (estado.observacoes.trim()) {
            alteracoesPropostas.observacoes = estado.observacoes.trim();
          }
        }
        return {
          requestId: imovel.requestId,
          decisao: estado.decisao as Decisao,
          alteracoesPropostas:
            Object.keys(alteracoesPropostas).length > 0 ? alteracoesPropostas : undefined,
        };
      });

      const resultado = await enviarRespostaValidacao({ organizationId, token, respostas });
      if (!resultado.ok) {
        toast.error(resultado.erro ?? "Não foi possível enviar sua resposta.");
        return;
      }
      setEnviado(true);
    } finally {
      setEnviando(false);
    }
  }

  if (enviado) {
    return (
      <Card className="mt-6">
        <CardContent className="py-8 text-center">
          <p className="text-base font-medium text-slate-900">
            Suas informações foram recebidas e serão analisadas pela imobiliária responsável.
          </p>
        </CardContent>
      </Card>
    );
  }

  return (
    <div className="mt-6 space-y-6">
      {imoveis.map((imovel) => {
        const estado = estados[imovel.requestId];
        const snapshot = imovel.snapshot;
        return (
          <Card key={imovel.requestId}>
            <CardContent className="space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900">
                  Imóvel #{imovel.codigo} — {String(snapshot.title ?? "")}
                </p>
                <p className="text-sm text-slate-600">{imovel.localizacao}</p>
                <p className="mt-1 text-sm text-slate-600">
                  {snapshot.price != null && `Venda: ${formatarPreco(snapshot.price)}`}
                  {snapshot.price != null && snapshot.rentPrice != null && " · "}
                  {snapshot.rentPrice != null && `Locação: ${formatarPreco(snapshot.rentPrice)}`}
                </p>
              </div>

              <div className="flex flex-wrap gap-2" role="radiogroup" aria-label={`Decisão para o imóvel ${imovel.codigo}`}>
                {OPCOES.map((opcao) => (
                  <button
                    key={opcao.valor}
                    type="button"
                    role="radio"
                    aria-checked={estado.decisao === opcao.valor}
                    onClick={() => atualizarDecisao(imovel.requestId, opcao.valor)}
                    className={cn(
                      "rounded-full border px-3 py-1.5 text-sm font-medium transition-colors",
                      estado.decisao === opcao.valor
                        ? "border-blue-600 bg-blue-50 text-blue-700"
                        : "border-slate-200 text-slate-600 hover:border-slate-300"
                    )}
                  >
                    {opcao.rotulo}
                  </button>
                ))}
              </div>

              {estado.decisao === "PROPOE_ALTERACAO" && (
                <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-100 bg-slate-50/60 p-3 sm:grid-cols-3">
                  {CAMPOS_EDITAVEIS.map((campo) => (
                    <div key={campo.chave} className="space-y-1">
                      <Label htmlFor={`${imovel.requestId}-${campo.chave}`} className="text-xs">
                        {campo.rotulo}
                      </Label>
                      <Input
                        id={`${imovel.requestId}-${campo.chave}`}
                        inputMode="decimal"
                        placeholder={
                          snapshot[campo.chave] != null ? String(snapshot[campo.chave]) : ""
                        }
                        value={estado.alteracoes[campo.chave] ?? ""}
                        onChange={(e) =>
                          atualizarCampo(imovel.requestId, campo.chave, e.target.value)
                        }
                      />
                    </div>
                  ))}
                  <div className="col-span-full space-y-1">
                    <Label htmlFor={`${imovel.requestId}-observacoes`} className="text-xs">
                      Observações
                    </Label>
                    <Textarea
                      id={`${imovel.requestId}-observacoes`}
                      value={estado.observacoes}
                      onChange={(e) => atualizarObservacoes(imovel.requestId, e.target.value)}
                      placeholder="Conte o que mudou, se precisar."
                    />
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        );
      })}

      <Button
        type="button"
        className="w-full"
        disabled={!todasDecididas || enviando}
        onClick={enviar}
      >
        {enviando ? "Enviando..." : "Enviar minhas respostas"}
      </Button>
      {!todasDecididas && (
        <p className="text-center text-xs text-slate-500">
          Escolha uma opção para cada imóvel antes de enviar.
        </p>
      )}
    </div>
  );
}
