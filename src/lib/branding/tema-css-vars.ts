import type { CSSProperties } from "react";
import type { Tema } from "@/lib/branding/temas";

// Mesmo subconjunto de CSS vars que [orgSlug]/layout.tsx já injeta pro
// site público (--primary/--primary-foreground/--primary-hover) — só o
// que os componentes shadcn (Button, foco de Input) realmente
// consomem. Extraído aqui porque as 3 telas do ciclo de acesso de /app
// (login/recuperar-senha/redefinir-senha) escopam isso no PRÓPRIO Card,
// nunca no layout — diferente do site público, o resto do painel
// administrativo (depois do login) nunca vê estas vars.
export function temaCssVars(tema: Tema): CSSProperties {
  return {
    "--primary": tema.primary,
    "--primary-foreground": tema.onPrimary,
    "--primary-hover": tema.primaryHover,
  } as CSSProperties;
}
