"use client";

import { useEffect, useRef, useState } from "react";
import {
  CATALOGO_TEMAS,
  LABEL_TEMA_CUSTOMIZADO,
  TEMA_PADRAO_ID,
  THEME_ID_CUSTOMIZADO,
  type Tema,
} from "@/lib/branding/temas";
import { assinarPaleta } from "@/lib/branding/canal-previa-tema";

function SwatchTema({
  tema,
  selecionado,
  inputRef,
}: {
  tema: Tema;
  selecionado: boolean;
  inputRef?: React.Ref<HTMLInputElement>;
}) {
  return (
    <label
      key={tema.id}
      className="relative flex min-w-0 flex-col items-start gap-2 rounded-lg border p-3 cursor-pointer sm:flex-row sm:items-center has-[:checked]:border-primary has-[:checked]:ring-1 has-[:checked]:ring-primary"
    >
      <input
        ref={inputRef}
        type="radio"
        name="themeId"
        value={tema.id}
        defaultChecked={selecionado}
        className="sr-only"
      />
      <span className="flex -space-x-1 shrink-0">
        <span
          className="w-5 h-5 rounded-full border border-black/10"
          style={{ backgroundColor: tema.primary }}
        />
        <span
          className="w-5 h-5 rounded-full border border-black/10"
          style={{ backgroundColor: tema.secondary }}
        />
        <span
          className="w-5 h-5 rounded-full border border-black/10"
          style={{ backgroundColor: tema.border }}
        />
      </span>
      <span className="min-w-0 break-words text-sm">{tema.label}</span>
    </label>
  );
}

// Grade dos temas pré-definidos — nunca um color picker livre. Cada opção
// é um radio nativo (name="themeId") com as pastilhas de cor lidas direto
// do catálogo em código, renderizadas no servidor. A grade é derivada de
// CATALOGO_TEMAS, sem lista/posição fixa: acrescentar um tema ao catálogo
// já o faz aparecer aqui (e ser aceito pela action, que monta o enum de
// themeId a partir das mesmas chaves).
//
// "Personalizado" SEMPRE aparece como a última pastilha da grade — não só
// quando a organização já salvou uma paleta antes. Antes desta correção,
// a pastilha só existia depois de um primeiro save bem-sucedido, o que
// criava um impasse: gerar a paleta pelo logotipo (GeradorTemaLogotipo,
// card irmão) editava as cores e a prévia, mas o radio "themeId" nunca
// saía do tema predefinido que estava marcado — ao clicar em "Salvar
// alterações", a action gravava customTheme como null (ver
// configuracoes/actions.ts:351, que só persiste a paleta do formulário
// quando themeId === THEME_ID_CUSTOMIZADO) e a paleta gerada se perdia em
// silêncio, mesmo a prévia mostrando as cores novas corretamente.
//
// A correção: este componente assina o mesmo canal de evento que o editor
// de cores publica (assinarPaleta/publicarPaleta, Fase 62) e, a cada
// paleta nova (gerar pelo logotipo, restaurar padrão, digitar um hex
// válido ou usar o conta-gotas), marca o radio "Personalizado" como
// selecionado via ref direta no DOM — sem levantar o estado da paleta
// pra cá (o comentário original do canal já explica por que isso foi
// descartado: re-renderizaria a tela inteira a cada tecla digitada). Só
// esta pastilha re-renderiza, pra mostrar as cores em tempo real.
export function SeletorTema({
  themeIdAtual,
  temaCustomizado,
}: {
  themeIdAtual: string | null;
  temaCustomizado?: Tema | null;
}) {
  const selecionadoInicial = themeIdAtual ?? TEMA_PADRAO_ID;

  // Até a organização gerar sua primeira paleta, a pastilha "Personalizado"
  // mostra as cores do tema padrão só como referência visual — some assim
  // que o editor publicar a primeira paleta de verdade.
  const [temaPersonalizadoAoVivo, setTemaPersonalizadoAoVivo] = useState<Tema>(
    temaCustomizado ?? { ...CATALOGO_TEMAS[TEMA_PADRAO_ID], id: THEME_ID_CUSTOMIZADO }
  );
  const radioPersonalizadoRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return assinarPaleta((tokens) => {
      setTemaPersonalizadoAoVivo((atual) => ({ ...atual, ...tokens }));
      // Qualquer evento vindo do editor significa que a pessoa está
      // ativamente personalizando a paleta — selecionar o radio
      // "Personalizado" é o que garante que o "Salvar alterações" (campo
      // comum do formulário, não um botão à parte) persista essa paleta
      // em vez de descartá-la por causa do tema predefinido que estava
      // marcado antes.
      if (radioPersonalizadoRef.current) radioPersonalizadoRef.current.checked = true;
    });
  }, []);

  return (
    <div className="min-w-0 space-y-1.5">
      <p className="min-w-0 break-words text-sm font-medium">Tema do site público</p>
      <p className="min-w-0 break-words text-sm text-muted-foreground mb-2">
        Define as cores de destaque (botões, links, bordas) das páginas
        públicas do seu site.
      </p>
      <div className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {Object.values(CATALOGO_TEMAS).map((tema) => (
          <SwatchTema key={tema.id} tema={tema} selecionado={tema.id === selecionadoInicial} />
        ))}
        <SwatchTema
          tema={{ ...temaPersonalizadoAoVivo, label: LABEL_TEMA_CUSTOMIZADO }}
          selecionado={selecionadoInicial === THEME_ID_CUSTOMIZADO}
          inputRef={radioPersonalizadoRef}
        />
      </div>
    </div>
  );
}
