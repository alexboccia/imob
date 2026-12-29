import { prisma } from "@/lib/prisma";
import { ordenarPlanos } from "@/lib/platform/planos-ordem";

// Fase 152.2 — Comparador de planos. Leitura pura dos relacionamentos
// REAIS (Plan.planLimits, Plan.planModules.module) — nunca presume que
// um módulo pertence a um plano pelo nome comercial (brief, seção 6:
// "Não presuma que um determinado módulo pertence a um plano apenas
// com base no nome comercial"). Mesma lógica de moduloHabilitado
// (src/lib/entitlements.ts): ausência de linha PlanModule pra
// (planId, moduleId) = módulo NÃO incluído, idêntico a uma linha com
// enabled=false — nunca reimplementada aqui, só consumida pelos dados
// já carregados.

export type PlanoComparavel = {
  id: string;
  code: string;
  name: string;
  priceMonthlyCents: number | null;
  isTrial: boolean;
  trialDays: number | null;
  active: boolean;
  limites: { PROPERTIES: number | null; PHOTOS_PER_PROPERTY: number | null; USERS: number | null; CRM_CLIENTS: number | null };
  modulos: Record<string, boolean>; // moduleCode -> habilitado
};

export type ModuloCatalogo = { code: string; name: string };

export async function buscarPlanosParaComparar(): Promise<{
  planos: PlanoComparavel[];
  modulosCatalogo: ModuloCatalogo[];
}> {
  const [planosBrutos, modulosCatalogo] = await Promise.all([
    prisma.plan.findMany({
      include: {
        planLimits: true,
        planModules: { include: { module: true } },
      },
    }),
    // Catálogo COMPLETO de módulos ativos — mesmo quando nenhum plano o
    // habilita ainda, ele aparece na matriz (coluna "não incluído" em
    // todo plano), nunca omitido por falta de uso atual.
    prisma.module.findMany({ where: { active: true }, select: { code: true, name: true }, orderBy: { name: "asc" } }),
  ]);

  const planos: PlanoComparavel[] = ordenarPlanos(planosBrutos).map((plano) => {
    const lim = (feature: string) => plano.planLimits.find((l) => l.feature === feature)?.limit ?? null;
    const modulos: Record<string, boolean> = {};
    for (const catalogo of modulosCatalogo) {
      const pm = plano.planModules.find((m) => m.module.code === catalogo.code);
      modulos[catalogo.code] = pm?.enabled ?? false;
    }
    return {
      id: plano.id,
      code: plano.code,
      name: plano.name,
      priceMonthlyCents: plano.priceMonthlyCents,
      isTrial: plano.isTrial,
      trialDays: plano.trialDays,
      active: plano.active,
      limites: {
        PROPERTIES: lim("PROPERTIES"),
        PHOTOS_PER_PROPERTY: lim("PHOTOS_PER_PROPERTY"),
        USERS: lim("USERS"),
        CRM_CLIENTS: lim("CRM_CLIENTS"),
      },
      modulos,
    };
  });

  return { planos, modulosCatalogo };
}
