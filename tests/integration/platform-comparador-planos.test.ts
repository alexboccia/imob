import { describe, test, expect, afterEach } from "vitest";
import { criarCenario } from "@/test/fixtures";
import { buscarPlanosParaComparar } from "@/lib/platform/comparador-planos";

// Fase 152.2 — mesma lição de isolamento das fases 151.1/152.1:
// criarCenario cria um Plan exclusivo por teste, então o comparador
// pode ser verificado filtrando pelo próprio planId, sem depender do
// catálogo inteiro de planos/módulos (que é compartilhado entre testes
// paralelos sob fileParallelism).
describe("buscarPlanosParaComparar (Fase 152.2)", () => {
  let cenario: Awaited<ReturnType<typeof criarCenario>> | null = null;

  afterEach(async () => {
    if (cenario) {
      await cenario.destruir();
      cenario = null;
    }
  });

  test("HA) um plano só mostra 'incluído' os módulos que ele REALMENTE habilita — nunca presumido pelo nome", async () => {
    cenario = await criarCenario({
      modulos: ["core", "whatsapp"],
      modulosDesabilitados: ["ia"],
      limites: { PROPERTIES: 50, USERS: 1 },
    });

    const { planos } = await buscarPlanosParaComparar();
    const meuPlano = planos.find((p) => p.id === cenario!.plano.id);
    expect(meuPlano).toBeDefined();
    expect(meuPlano!.modulos.core).toBe(true);
    expect(meuPlano!.modulos.whatsapp).toBe(true);
    // Desabilitado explicitamente (linha existe, enabled:false).
    expect(meuPlano!.modulos.ia).toBe(false);
    // Nunca associado a este plano (nenhuma linha PlanModule) — mesmo
    // resultado de "desabilitado": módulo não incluído.
    expect(meuPlano!.modulos.crm).toBe(false);
  });

  test("HB) limites configurados aparecem como número; feature sem linha em PlanLimit aparece como ilimitado (null)", async () => {
    cenario = await criarCenario({ limites: { PROPERTIES: 10 } });

    const { planos } = await buscarPlanosParaComparar();
    const meuPlano = planos.find((p) => p.id === cenario!.plano.id);
    expect(meuPlano!.limites.PROPERTIES).toBe(10);
    // USERS nunca foi configurado pra este plano de teste.
    expect(meuPlano!.limites.USERS).toBeNull();
  });

  test("HC) plano em trial expõe isTrial/trialDays corretamente", async () => {
    cenario = await criarCenario({ isTrial: true, trialDays: 14 });

    const { planos } = await buscarPlanosParaComparar();
    const meuPlano = planos.find((p) => p.id === cenario!.plano.id);
    expect(meuPlano!.isTrial).toBe(true);
    expect(meuPlano!.trialDays).toBe(14);
  });

  test("HD) o catálogo de módulos retornado inclui módulos existentes mesmo que este plano não os use", async () => {
    cenario = await criarCenario({ modulos: ["core"] });

    const { modulosCatalogo } = await buscarPlanosParaComparar();
    // "crm" já existe no catálogo real da Syntaks (seed/outras fases) —
    // precisa aparecer na lista de módulos mesmo que este plano
    // específico não o tenha habilitado.
    expect(modulosCatalogo.some((m) => m.code === "crm")).toBe(true);
  });
});
