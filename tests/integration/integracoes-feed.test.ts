import { describe, test, expect, afterEach } from "vitest";
import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel } from "@/test/fixtures";
import {
  resolverIntegracaoPorToken,
  gerarFeedParaIntegracao,
} from "@/lib/integracoes/feed-service";
import { gerarTokenFeed, hashTokenFeed } from "@/lib/integracoes/token";

// =======================================================================
// Fase 148 — Central de Integrações Imobiliárias
// =======================================================================
// Cobre as garantias que mais importam aqui: isolamento multi-tenant,
// bloqueio absoluto de organização Demo na rota pública, os dois modos
// de seleção (automático vs manual) e o estado persistido em
// PortalListing a cada geração de feed.

type Cenario = Awaited<ReturnType<typeof criarCenario>>;
const cenarios: Cenario[] = [];

afterEach(async () => {
  while (cenarios.length) await cenarios.pop()!.destruir();
});

async function novoCenario(opcoes: { isDemo?: boolean } = {}): Promise<Cenario> {
  const cenario = await criarCenario();
  if (opcoes.isDemo) {
    await prisma.organization.update({
      where: { id: cenario.organization.id },
      data: { isDemo: true },
    });
  }
  cenarios.push(cenario);
  return cenario;
}

async function criarIntegracao(opcoes: {
  organizationId: string;
  provider: "CRECI" | "EIMOVEL" | "LOFT" | "BUSKAZA" | "DEZTOP";
  enabled?: boolean;
  autoPublish?: boolean;
  creci?: string;
}) {
  const tokenBruto = gerarTokenFeed();
  await prisma.organizationIntegration.create({
    data: {
      organizationId: opcoes.organizationId,
      provider: opcoes.provider,
      enabled: opcoes.enabled ?? true,
      autoPublish: opcoes.autoPublish ?? false,
      feedTokenHash: hashTokenFeed(tokenBruto),
      creci: opcoes.creci ?? "123456-F",
    },
  });
  return { tokenBruto };
}

// Imóvel completo o bastante pra ser elegível nos dois formatos
// (endereço, CEP, área, foto) — os testes de elegibilidade detalhada
// vivem em src/lib/integracoes/elegibilidade.test.ts; aqui o foco é o
// fluxo ponta a ponta do feed-service.
async function imovelElegivel(organizationId: string, titulo: string) {
  const imovel = await criarImovel({
    organizationId,
    title: titulo,
    type: "Apartamento",
    purpose: "SALE",
    price: 500_000,
    privateArea: 70,
    bedrooms: 2,
    bathrooms: 1,
    parkingSpots: 1,
  });
  // description, não title, é o que o formato CRECI reproduz no XML
  // (tag <obs>) — o VRSync também usa <Title> separado, mas pôr o
  // mesmo texto nos dois deixa os testes válidos pra qualquer um dos
  // dois formatos sem precisar saber qual provider está sendo testado.
  await prisma.property.update({
    where: { id: imovel.id, organizationId },
    data: {
      description: titulo,
      street: "Rua de Teste",
      number: "100",
      zipCode: "01000-000",
    },
  });
  await prisma.media.create({
    data: {
      organizationId,
      propertyId: imovel.id,
      type: "PHOTO",
      url: "https://example.invalid/foto.jpg",
      isCover: true,
    },
  });
  return imovel;
}

describe("resolverIntegracaoPorToken", () => {
  test("token inválido não resolve nada", async () => {
    const resultado = await resolverIntegracaoPorToken("CRECI", "token-que-nao-existe");
    expect(resultado).toBeNull();
  });

  test("integração desabilitada não resolve, mesmo com token correto", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      enabled: false,
    });

    expect(await resolverIntegracaoPorToken("CRECI", tokenBruto)).toBeNull();
  });

  test("provider errado na URL não resolve, mesmo com o token certo", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
    });

    expect(await resolverIntegracaoPorToken("EIMOVEL", tokenBruto)).toBeNull();
  });

  test("token correto resolve a organização certa", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
    });

    const resultado = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    expect(resultado?.organizationId).toBe(cenario.organization.id);
  });

  test("token revogado (rotacionado) para de resolver — a URL antiga morre imediatamente", async () => {
    const cenario = await novoCenario();
    const { tokenBruto: tokenAntigo } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
    });
    expect(await resolverIntegracaoPorToken("CRECI", tokenAntigo)).not.toBeNull();

    // Rotação real: mesma operação que a tela de Integrações faz ao
    // gerar uma nova URL — troca só o hash, nunca cria uma segunda linha.
    const tokenNovo = gerarTokenFeed();
    await prisma.organizationIntegration.update({
      where: { organizationId_provider: { organizationId: cenario.organization.id, provider: "CRECI" } },
      data: { feedTokenHash: hashTokenFeed(tokenNovo) },
    });

    expect(await resolverIntegracaoPorToken("CRECI", tokenAntigo)).toBeNull();
    expect(await resolverIntegracaoPorToken("CRECI", tokenNovo)).not.toBeNull();
  });
});

describe("gerarFeedParaIntegracao — bloqueio de organização Demo", () => {
  test("organização isDemo=true nunca gera feed pela rota pública (permitirDemo: false)", async () => {
    const cenario = await novoCenario({ isDemo: true });
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    await imovelElegivel(cenario.organization.id, "Imóvel Demo");

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado).toBeNull();
  });

  test("organização isDemo=true gera feed só na prévia interna (permitirDemo: true)", async () => {
    const cenario = await novoCenario({ isDemo: true });
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    await imovelElegivel(cenario.organization.id, "Imóvel Demo");

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: true });

    expect(resultado?.totalExportados).toBe(1);
    expect(resultado?.xml).toContain("Imóvel Demo");
  });

  test("organização real (isDemo=false) gera feed normalmente pela rota pública", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    await imovelElegivel(cenario.organization.id, "Imóvel Real");

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(1);
  });
});

describe("gerarFeedParaIntegracao — seleção automática vs manual", () => {
  test("autoPublish=true inclui todo imóvel elegível, sem seleção explícita", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "EIMOVEL",
      autoPublish: true,
    });
    await imovelElegivel(cenario.organization.id, "Auto A");
    await imovelElegivel(cenario.organization.id, "Auto B");

    const integracao = await resolverIntegracaoPorToken("EIMOVEL", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(2);
  });

  test("autoPublish=false só inclui imóvel com seleção explícita (PortalListing SELECTED)", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "EIMOVEL",
      autoPublish: false,
    });
    const selecionado = await imovelElegivel(cenario.organization.id, "Selecionado");
    await imovelElegivel(cenario.organization.id, "Não selecionado");

    await prisma.portalListing.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: selecionado.id,
        provider: "EIMOVEL",
        status: "SELECTED",
      },
    });

    const integracao = await resolverIntegracaoPorToken("EIMOVEL", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(1);
    expect(resultado?.xml).toContain("Selecionado");
    expect(resultado?.xml).not.toContain("Não selecionado");
  });

  test("retirada (WITHDRAWN) tira o imóvel do próximo feed, mesmo em modo manual", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "EIMOVEL",
      autoPublish: false,
    });
    const imovel = await imovelElegivel(cenario.organization.id, "Retirado");
    await prisma.portalListing.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: imovel.id,
        provider: "EIMOVEL",
        status: "WITHDRAWN",
        withdrawnAt: new Date(),
      },
    });

    const integracao = await resolverIntegracaoPorToken("EIMOVEL", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(0);
  });
});

describe("gerarFeedParaIntegracao — elegibilidade e persistência de status", () => {
  test("imóvel sem foto fica PENDING, não entra no XML, e o motivo fica registrado", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    const semFoto = await criarImovel({
      organizationId: cenario.organization.id,
      title: "Sem Foto",
      type: "Apartamento",
      purpose: "SALE",
      price: 400_000,
      privateArea: 50,
    });
    await prisma.property.update({
      where: { id: semFoto.id, organizationId: cenario.organization.id },
      data: { street: "Rua X", number: "1", zipCode: "02000-000" },
    });

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(0);
    expect(resultado?.totalPendentes).toBe(1);
    expect(resultado?.xml).not.toContain("Sem Foto");

    const listing = await prisma.portalListing.findUniqueOrThrow({
      where: {
        propertyId_provider: { propertyId: semFoto.id, provider: "CRECI" },
        organizationId: cenario.organization.id,
      },
    });
    expect(listing.status).toBe("PENDING");
    expect(listing.lastError).toContain("foto");
  });

  test("imóvel exportado grava EXPORTED e lastExportedAt", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    const imovel = await imovelElegivel(cenario.organization.id, "Exportado");

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    const listing = await prisma.portalListing.findUniqueOrThrow({
      where: {
        propertyId_provider: { propertyId: imovel.id, provider: "CRECI" },
        organizationId: cenario.organization.id,
      },
    });
    expect(listing.status).toBe("EXPORTED");
    expect(listing.lastExportedAt).not.toBeNull();
  });

  test("imóvel RESERVED/DRAFT/arquivado nunca entra no feed (mesma regra pública da Fase 147)", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    const rascunho = await imovelElegivel(cenario.organization.id, "Rascunho");
    await prisma.property.update({
      where: { id: rascunho.id, organizationId: cenario.organization.id },
      data: { status: "DRAFT" },
    });

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(0);
    expect(resultado?.xml).not.toContain("Rascunho");
  });

  test("portal sem especificação pública (Buskaza/Deztop) nunca gera feed", async () => {
    const cenario = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: cenario.organization.id,
      provider: "BUSKAZA",
      autoPublish: true,
    });
    await imovelElegivel(cenario.organization.id, "Qualquer Um");

    const integracao = await resolverIntegracaoPorToken("BUSKAZA", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado).toBeNull();
  });
});

describe("gerarFeedParaIntegracao — isolamento multi-tenant", () => {
  test("feed de uma organização nunca inclui imóvel de outra", async () => {
    const orgA = await novoCenario();
    const orgB = await novoCenario();
    const { tokenBruto } = await criarIntegracao({
      organizationId: orgA.organization.id,
      provider: "CRECI",
      autoPublish: true,
    });
    await imovelElegivel(orgA.organization.id, "Imóvel da Org A");
    await imovelElegivel(orgB.organization.id, "Imóvel da Org B");

    const integracao = await resolverIntegracaoPorToken("CRECI", tokenBruto);
    const resultado = await gerarFeedParaIntegracao(integracao!, { permitirDemo: false });

    expect(resultado?.totalExportados).toBe(1);
    expect(resultado?.xml).toContain("Imóvel da Org A");
    expect(resultado?.xml).not.toContain("Imóvel da Org B");
  });
});
