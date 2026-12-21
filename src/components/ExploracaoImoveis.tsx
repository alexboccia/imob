"use client";

import { useState } from "react";
import Link from "next/link";
import { TITULO_SECAO, SUBTITULO_SECAO } from "@/lib/site-typography";
import {
  CATEGORIAS_EXPLORACAO_ROTULO,
  CATEGORIAS_EXPLORACAO_ROTULO_SINGULAR,
  CATEGORIAS_EXPLORACAO_FEMININO,
  type SecaoExploracao,
} from "@/lib/exploracao-imoveis-config";

// Fase 146 — "Explore nossos imóveis" na Home pública. Server Component
// (page.tsx) já filtrou e ordenou os dados (buscarSecoesExploracao);
// este componente só decide QUAL aba está ativa e QUANTOS itens
// aparecem — nenhuma consulta nova, nenhum round-trip pra trocar de
// aba.
const QUANTIDADE_INICIAL = 16;

function conjuncaoDeRotulos(rotulos: string[]): string {
  if (rotulos.length === 0) return "";
  if (rotulos.length === 1) return rotulos[0];
  return `${rotulos.slice(0, -1).join(", ")} ou ${rotulos[rotulos.length - 1]}`;
}

export function ExploracaoImoveis({
  secoes,
  basePath,
}: {
  secoes: SecaoExploracao[];
  basePath: string;
}) {
  const [categoriaAtiva, setCategoriaAtiva] = useState(secoes[0]?.categoria);
  const [mostrarTodos, setMostrarTodos] = useState(false);

  // Nenhuma categoria habilitada com imóvel elegível — a seção inteira
  // não existe (item 5 do pedido), nunca um estado vazio no meio do
  // site.
  if (secoes.length === 0) return null;

  const secaoAtiva = secoes.find((s) => s.categoria === categoriaAtiva) ?? secoes[0];
  const itensVisiveis = mostrarTodos
    ? secaoAtiva.itens
    : secaoAtiva.itens.slice(0, QUANTIDADE_INICIAL);
  const temMais = secaoAtiva.itens.length > QUANTIDADE_INICIAL && !mostrarTodos;

  const subtitulo = `Encontre imóveis por ${conjuncaoDeRotulos(
    secoes.map((s) => CATEGORIAS_EXPLORACAO_ROTULO_SINGULAR[s.categoria])
  )}.`;

  return (
    <section className="mx-auto max-w-6xl px-4 py-12">
      <div className="mb-6">
        <h2 className={TITULO_SECAO}>Explore nossos imóveis</h2>
        <p className={`${SUBTITULO_SECAO} mt-1`}>{subtitulo}</p>
      </div>

      {/* Barra de abas só com 2+ categorias — uma categoria sozinha não
          precisa de controle nenhum pra "escolher" (item 8 do pedido:
          "evitar uma barra de abas desnecessária"). */}
      {secoes.length > 1 && (
        <div
          role="tablist"
          aria-label="Categoria de exploração"
          className="mb-5 flex flex-wrap gap-2"
        >
          {secoes.map((secao) => {
            const ativa = secao.categoria === secaoAtiva.categoria;
            return (
              <button
                key={secao.categoria}
                type="button"
                role="tab"
                aria-selected={ativa}
                onClick={() => {
                  setCategoriaAtiva(secao.categoria);
                  setMostrarTodos(false);
                }}
                className={`rounded-full border px-4 py-2 text-sm font-medium transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none ${
                  ativa
                    ? "border-primary bg-primary text-primary-foreground"
                    : "border-gray-300 text-gray-700 hover:border-gray-400"
                }`}
              >
                {CATEGORIAS_EXPLORACAO_ROTULO[secao.categoria]}
              </button>
            );
          })}
        </div>
      )}

      <div
        role="tabpanel"
        className="flex flex-wrap gap-2"
        aria-label={CATEGORIAS_EXPLORACAO_ROTULO[secaoAtiva.categoria]}
      >
        {itensVisiveis.map((item) => (
          <Link
            key={`${item.rotulo}-${JSON.stringify(item.query)}`}
            href={`${basePath}/imoveis?${new URLSearchParams(item.query).toString()}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-gray-300 px-4 py-2 text-sm text-gray-700 transition-colors hover:border-primary hover:text-primary focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <span>{item.rotulo}</span>
            <span className="text-gray-400">·</span>
            <span className="font-medium">{item.quantidade}</span>
          </Link>
        ))}
      </div>

      {temMais && (
        <button
          type="button"
          onClick={() => setMostrarTodos(true)}
          className="mt-4 text-sm font-medium text-primary hover:underline"
        >
          {CATEGORIAS_EXPLORACAO_FEMININO[secaoAtiva.categoria] ? "Ver todas as" : "Ver todos os"}{" "}
          {secaoAtiva.itens.length}{" "}
          {CATEGORIAS_EXPLORACAO_ROTULO[secaoAtiva.categoria].toLowerCase()}
        </button>
      )}
    </section>
  );
}
