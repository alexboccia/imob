import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel } from "@/test/fixtures";
import { buscarMonitoramentoUtilizacao } from "@/lib/platform/monitoramento-utilizacao";

// Fase 152.5 — mesma lição de isolamento das fases 151/152 anteriores:
// criarCenario cria um Plan exclusivo, então basta filtrar o resultado
// global pelo organizationId do próprio teste pra verificar com
// segurança sob fileParallelism.
describe("buscarMonitoramentoUtilizacao (Fase 152.5)", () => {
  let cenario: Awaited<ReturnType<typeof criarCenario>> | null = null;

  afterEach(async () => {
    if (cenario) {
      await cenario.destruir();
      cenario = null;
    }
  });

  test("KA) organização com 9 de 10 imóveis (90%) aparece em 'quase no limite', nunca em 'perto'", async () => {
    cenario = await criarCenario({ limites: { PROPERTIES: 10, USERS: 100 } });
    for (let i = 0; i < 9; i++) await criarImovel({ organizationId: cenario.organization.id });

    const dados = await buscarMonitoramentoUtilizacao();
    const idDaMinhaOrg = cenario.organization.id;
    expect(dados.organizacoesQuaseNoLimite.some((o) => o.id === idDaMinhaOrg)).toBe(true);
    expect(dados.organizacoesPertoDoLimite.some((o) => o.id === idDaMinhaOrg)).toBe(false);
    expect(dados.organizacoesNoLimiteOuAcima.some((o) => o.id === idDaMinhaOrg)).toBe(false);
  });

  test("KB) organização Demo nunca aparece em nenhuma lista, mesmo acima do limite", async () => {
    cenario = await criarCenario({ limites: { PROPERTIES: 1 } });
    await prisma.organization.update({ where: { id: cenario.organization.id }, data: { isDemo: true } });
    await criarImovel({ organizationId: cenario.organization.id });
    await criarImovel({ organizationId: cenario.organization.id });

    const dados = await buscarMonitoramentoUtilizacao();
    const idDaMinhaOrg = cenario.organization.id;
    const emAlgumaLista = [
      ...dados.organizacoesPertoDoLimite,
      ...dados.organizacoesQuaseNoLimite,
      ...dados.organizacoesNoLimiteOuAcima,
    ].some((o) => o.id === idDaMinhaOrg);
    expect(emAlgumaLista).toBe(false);
  });

  test("KC) organização com override de limite ilimitado nunca aparece como 'no limite ou acima'", async () => {
    cenario = await criarCenario({ limites: { PROPERTIES: 1 } });
    await prisma.organizationLimitOverride.create({
      data: { organizationId: cenario.organization.id, feature: "PROPERTIES", limit: null },
    });
    await criarImovel({ organizationId: cenario.organization.id });
    await criarImovel({ organizationId: cenario.organization.id });

    const dados = await buscarMonitoramentoUtilizacao();
    const idDaMinhaOrg = cenario.organization.id;
    expect(dados.organizacoesNoLimiteOuAcima.some((o) => o.id === idDaMinhaOrg)).toBe(false);
  });
});
