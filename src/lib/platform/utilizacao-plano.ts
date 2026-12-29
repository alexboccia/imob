// Fase 151.3 — monitoramento de limites dos planos.
//
// Pura, sem Prisma — os mesmos limiares de cor valem tanto pra ficha
// individual (UtilizacaoTab) quanto pra listagem (badge "perto do
// limite"), nunca duplicados entre os dois lugares.
//
// Limiares são alertas VISUAIS, nunca uma regra de bloqueio nova —
// verificarLimiteImoveis/verificarLimiteUsuarios/verificarLimiteFotos
// (src/lib/entitlements.ts) continuam sendo a única fonte de verdade
// sobre o que é permitido ou não.
export type CorUtilizacao = "verde" | "amarelo" | "laranja" | "vermelho";

// null = plano ilimitado para esta feature (ou organização sem limite
// configurado) — nunca "0% de um limite inexistente": a ausência de
// percentual é o estado correto, não um valor inventado.
export function calcularPercentualUtilizacao(total: number, limite: number | null): number | null {
  if (limite === null) return null;
  if (limite <= 0) return total > 0 ? 100 : 0;
  return Math.round((total / limite) * 100);
}

// Faixas do brief (seção "Fase 151.3"):
//   verde: < 70% · amarelo: 70%–<90% · laranja: 90%–<100% · vermelho: >=100%
export function corUtilizacao(percentual: number): CorUtilizacao {
  if (percentual >= 100) return "vermelho";
  if (percentual >= 90) return "laranja";
  if (percentual >= 70) return "amarelo";
  return "verde";
}

// Usado pela listagem de organizações (badge "perto do limite") — maior
// percentual entre as features informadas, só a partir de 70% (mesmo
// limiar "amarelo"). Abaixo disso não é destacado na listagem.
export function corUtilizacaoLimiteMaisCritico(
  pares: { total: number; limite: number | null }[]
): CorUtilizacao | null {
  const percentuais = pares
    .map(({ total, limite }) => calcularPercentualUtilizacao(total, limite))
    .filter((p): p is number => p !== null);
  if (percentuais.length === 0) return null;
  const maior = Math.max(...percentuais);
  return maior >= 70 ? corUtilizacao(maior) : null;
}

export const CLASSES_COR_UTILIZACAO: Record<CorUtilizacao, { barra: string; texto: string }> = {
  verde: { barra: "bg-green-600", texto: "text-green-700" },
  amarelo: { barra: "bg-amber-500", texto: "text-amber-700" },
  laranja: { barra: "bg-orange-500", texto: "text-orange-700" },
  vermelho: { barra: "bg-red-600", texto: "text-red-700" },
};
