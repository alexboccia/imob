import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel } from "@/test/fixtures";
import { buscarSecoesExploracaoSemCache } from "@/lib/exploracao-imoveis";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

// Property é tenant-scoped (ver TENANT_SCOPED_MODELS em src/lib/prisma.ts)
// — todo update exige organizationId explícito no where.
async function arquivar(organizationId: string, propertyId: string) {
  await prisma.property.updateMany({
    where: { id: propertyId, organizationId },
    data: { archivedAt: new Date() },
  });
}

async function vincularEmpreendimento(opcoes: {
  organizationId: string;
  propertyId: string;
  developmentId: string;
}) {
  await prisma.property.updateMany({
    where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
    data: { developmentId: opcoes.developmentId },
  });
}

describe("Fase 146 — buscarSecoesExploracao (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function novoCenario() {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    return cenario;
  }

  test("conta bairros corretamente, agrupando por bairro+cidade", async () => {
    const cenario = await novoCenario();
    await criarImovel({
      organizationId: cenario.organization.id,
      city: "São Paulo",
      neighborhood: "Moema",
    });
    await criarImovel({
      organizationId: cenario.organization.id,
      city: "São Paulo",
      neighborhood: "Moema",
    });
    await criarImovel({
      organizationId: cenario.organization.id,
      city: "São Paulo",
      neighborhood: "Brooklin",
    });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["bairros"]);
    expect(secao.categoria).toBe("bairros");
    const moema = secao.itens.find((i) => i.rotulo.startsWith("Moema"));
    expect(moema?.quantidade).toBe(2);
    expect(moema?.query).toEqual({ bairro: "Moema", cidade: "São Paulo" });
  });

  test("bairros com o MESMO nome em cidades diferentes nunca se misturam", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Centro" });
    await criarImovel({ organizationId: cenario.organization.id, city: "Campinas", neighborhood: "Centro" });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["bairros"]);
    expect(secao.itens).toHaveLength(2);
    const rotulos = secao.itens.map((i) => i.rotulo).sort();
    expect(rotulos).toEqual(["Centro · Campinas", "Centro · São Paulo"]);
  });

  test("ordena por quantidade decrescente, desempate alfabético", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Zebra" });
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Amanda" });
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Amanda" });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["bairros"]);
    expect(secao.itens.map((i) => i.rotulo)).toEqual(["Amanda · São Paulo", "Zebra · São Paulo"]);
  });

  test("imóvel arquivado nunca é contado nem linkado, mesmo com status AVAILABLE", async () => {
    const cenario = await novoCenario();
    const imovel = await criarImovel({
      organizationId: cenario.organization.id,
      city: "São Paulo",
      neighborhood: "Pinheiros",
    });
    await arquivar(cenario.organization.id, imovel.id);

    const secoes = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["bairros"]);
    // Nenhuma seção: era o único imóvel, arquivado, então a categoria
    // fica sem nenhum item elegível e desaparece do array.
    expect(secoes).toHaveLength(0);
  });

  test("imóvel DRAFT/RESERVED/SOLD nunca é contado (só AVAILABLE é elegível)", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Rascunho", status: "DRAFT" });
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Reservado", status: "RESERVED" });
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo", neighborhood: "Vendido", status: "SOLD" });

    const secoes = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["bairros"]);
    expect(secoes).toHaveLength(0);
  });

  test("isolamento multi-tenant: imóvel de uma organização nunca aparece na exploração da outra", async () => {
    const cenarioA = await novoCenario();
    const cenarioB = await novoCenario();
    await criarImovel({ organizationId: cenarioA.organization.id, city: "Cidade A", neighborhood: "Bairro A" });
    await criarImovel({ organizationId: cenarioB.organization.id, city: "Cidade B Sigilosa", neighborhood: "Bairro B Sigiloso" });

    const [secao] = await buscarSecoesExploracaoSemCache(cenarioA.organization.id, ["bairros"]);
    const rotulos = secao.itens.map((i) => i.rotulo);
    expect(rotulos).toContain("Bairro A · Cidade A");
    expect(rotulos.join()).not.toContain("Sigiloso");
  });

  test("tipos de imóvel: contagem e query corretas", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, type: "Apartamento" });
    await criarImovel({ organizationId: cenario.organization.id, type: "Apartamento" });
    await criarImovel({ organizationId: cenario.organization.id, type: "Casa" });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["tipos"]);
    const apto = secao.itens.find((i) => i.rotulo === "Apartamento");
    expect(apto?.quantidade).toBe(2);
    expect(apto?.query).toEqual({ tipo: "Apartamento" });
  });

  test("cidades: contagem e query corretas", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo" });
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo" });
    await criarImovel({ organizationId: cenario.organization.id, city: "Cotia" });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["cidades"]);
    const sp = secao.itens.find((i) => i.rotulo === "São Paulo");
    expect(sp?.quantidade).toBe(2);
    expect(sp?.query).toEqual({ cidade: "São Paulo" });
  });

  test("condomínios: agrupa por developmentId (nunca por nome), devolve o id no filtro", async () => {
    const cenario = await novoCenario();
    const empreendimento = await prisma.development.create({
      data: { organizationId: cenario.organization.id, name: "Reserva das Flores" },
    });
    const imovel1 = await criarImovel({ organizationId: cenario.organization.id });
    const imovel2 = await criarImovel({ organizationId: cenario.organization.id });
    await vincularEmpreendimento({
      organizationId: cenario.organization.id,
      propertyId: imovel1.id,
      developmentId: empreendimento.id,
    });
    await vincularEmpreendimento({
      organizationId: cenario.organization.id,
      propertyId: imovel2.id,
      developmentId: empreendimento.id,
    });
    // Imóvel sem empreendimento algum nunca aparece aqui.
    await criarImovel({ organizationId: cenario.organization.id });

    const [secao] = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["condominios"]);
    expect(secao.itens).toHaveLength(1);
    expect(secao.itens[0].rotulo).toBe("Reserva das Flores");
    expect(secao.itens[0].quantidade).toBe(2);
    expect(secao.itens[0].query).toEqual({ empreendimento: empreendimento.id });
  });

  test("categoria habilitada sem nenhum imóvel elegível não aparece no resultado", async () => {
    const cenario = await novoCenario();
    await criarImovel({ organizationId: cenario.organization.id, city: "São Paulo" });
    // "condominios" habilitada, mas nenhum imóvel tem developmentId.
    const secoes = await buscarSecoesExploracaoSemCache(cenario.organization.id, ["cidades", "condominios"]);
    expect(secoes.map((s) => s.categoria)).toEqual(["cidades"]);
  });

  test("nenhuma categoria pedida devolve array vazio, sem consultar nada", async () => {
    const cenario = await novoCenario();
    const secoes = await buscarSecoesExploracaoSemCache(cenario.organization.id, []);
    expect(secoes).toEqual([]);
  });
});
