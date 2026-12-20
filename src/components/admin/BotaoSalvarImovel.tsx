"use client";

import { Save } from "lucide-react";
import { useFormStatus } from "react-dom";
import { Button } from "@/components/ui/button";

// Redesign da tela de edição de imóvel — CTA principal (item 4 da
// autorização): usado duas vezes (cabeçalho e rodapé). O do RODAPÉ
// continua DENTRO do <form> (useFormStatus funciona por contexto,
// sem nada extra). O do CABEÇALHO não pode mais estar dentro do
// <form> (ver `formId`/`pendenteExterno` abaixo) — por isso recebe o
// pending state do PRÓPRIO useActionState do pai (ImovelForm), em vez
// de useFormStatus(), e o atributo HTML `form` para continuar
// submetendo o formulário certo apesar de estar fora dele no DOM.
export function BotaoSalvarImovel({
  rotulo = "Salvar imóvel",
  formId,
  pendenteExterno,
}: {
  /** "Salvar alterações" na edição (item 4 da autorização); "Salvar
      imóvel" (default) continua valendo pro cadastro de um novo
      imóvel, fora do escopo desta fase. */
  rotulo?: string;
  /** Fase 145 — id do <form> a submeter via atributo HTML `form`,
      necessário quando este botão é renderizado FORA do <form> no
      DOM (ver ImovelForm.tsx: nenhum <form> pode conter outro
      <form> — HTML inválido que causava erro de hidratação). */
  formId?: string;
  /** Fase 145 — quando `formId` é usado, useFormStatus() não enxerga
      o <form> (não é mais ancestral no DOM) e sempre devolveria
      `pending: false`. O pai (que tem o próprio useActionState)
      passa o pending real por aqui. */
  pendenteExterno?: boolean;
}) {
  const { pending: pendingContexto } = useFormStatus();
  const pending = formId ? (pendenteExterno ?? false) : pendingContexto;

  return (
    <Button
      type="submit"
      form={formId}
      size="lg"
      disabled={pending}
      // Azul explícito (não a variante default, preta neste tema) — é o
      // CTA principal da página, com mais destaque que os demais botões
      // do cabeçalho (item 4 da autorização).
      className="gap-1.5 bg-blue-600 font-semibold text-white hover:bg-blue-700"
    >
      <Save className="size-4" />
      {pending ? "Salvando..." : rotulo}
    </Button>
  );
}
