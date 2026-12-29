// Fase P.9 (extraído pra cá na Fase 152.2, antes só existia dentro de
// plans/page.tsx) — ordem comercial explícita dos planos, nunca ordem
// incidental do banco (nome/code alfabético colocaria PREMIUM antes de
// PRO/STARTER). Reaproveitada por toda tela que lista planos em ordem
// comercial (listagem, comparador), nunca redefinida duas vezes.
const ORDEM_PLANOS = ["STARTER", "BASICO", "PRO", "PREMIUM"];

export function ordenarPlanos<T extends { code: string }>(planos: readonly T[]): T[] {
  return [...planos].sort((a, b) => {
    const posA = ORDEM_PLANOS.indexOf(a.code);
    const posB = ORDEM_PLANOS.indexOf(b.code);
    // Um código fora desta lista (nunca deveria acontecer, mas
    // defensivo) vai pro fim, ordenado por code entre si.
    if (posA === -1 && posB === -1) return a.code < b.code ? -1 : a.code > b.code ? 1 : 0;
    if (posA === -1) return 1;
    if (posB === -1) return -1;
    return posA - posB;
  });
}
