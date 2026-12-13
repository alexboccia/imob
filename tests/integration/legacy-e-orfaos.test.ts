import { describe, test, expect, afterEach, vi } from "vitest";

const mockAuth = vi.hoisted(() => vi.fn());

vi.mock("@/lib/platform/auth", () => ({
  auth: mockAuth,
  requirePlatformOperator: async () => {
    const { redirect } = await import("next/navigation");
    const { prisma } = await import("@/lib/prisma");
    const session = await mockAuth();
    if (!session?.user?.platformOperatorId) {
      redirect("/platform/login");
      throw new Error("NEXT_REDIRECT (mock): sem sessão/operador válido");
    }
    const operador = await prisma.platformOperator.findUnique({
      where: { id: session.user.platformOperatorId },
      select: { id: true, role: true, active: true },
    });
    if (!operador || !operador.active) {
      redirect("/platform/login");
      throw new Error("NEXT_REDIRECT (mock): sem sessão/operador válido");
    }
    return { id: operador.id, role: operador.role };
  },
}));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));

vi.mock("@aws-sdk/client-s3", () => {
  let objetosFake: { Key: string; Size?: number; LastModified?: Date }[] = [];
  class ListObjectsV2Command {
    input: { Bucket: string; ContinuationToken?: string };
    constructor(input: { Bucket: string; ContinuationToken?: string }) {
      this.input = input;
    }
  }
  class S3Client {
    async send(cmd: unknown) {
      if (cmd instanceof ListObjectsV2Command) {
        return { Contents: objetosFake, IsTruncated: false };
      }
      throw new Error("Comando S3 não mockado nesta suíte: " + (cmd as { constructor: { name: string } }).constructor.name);
    }
  }
  return {
    S3Client,
    ListObjectsV2Command,
    __setObjetosFake: (objetos: typeof objetosFake) => {
      objetosFake = objetos;
    },
  };
});

import { prisma } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";
import {
  inventariarFotosLegadas,
  reprocessarFotosLegadas,
  inventariarObjetosOrfaos,
} from "@/app/platform/storage-cleanup/legacy-e-orfaos-actions";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const s3mock = (await import("@aws-sdk/client-s3")) as any;

process.env.R2_BUCKET_NAME = "bucket-teste-mock";
process.env.R2_PUBLIC_URL = "https://midia-teste-mock.example/pub";
process.env.R2_ACCOUNT_ID = "conta-teste-mock";
process.env.R2_ACCESS_KEY_ID = "access-key-teste-mock";
process.env.R2_SECRET_ACCESS_KEY = "secret-key-teste-mock";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function autenticarComoOperador() {
  const operador = await criarPlatformOperator({ role: "SUPER_ADMIN" });
  mockAuth.mockResolvedValue({
    user: { platformOperatorId: operador.id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  return operador;
}

describe("Fase 120-E — reprocessamento de fotos legadas (gate desligado por padrão)", () => {
  let cenario: Cenario | undefined;
  let operadorId: string | undefined;

  afterEach(async () => {
    mockAuth.mockReset();
    delete process.env.LEGACY_REPROCESS_ENABLED;
    if (operadorId) await destruirPlatformOperator(operadorId);
    if (cenario) await cenario.destruir();
    cenario = undefined;
    operadorId = undefined;
  });

  test("inventário é sempre disponível (só leitura) e classifica por extensão", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const imovel = await prisma.property.create({
      data: { organizationId: cenario.organization.id, title: "Teste", type: "Apartamento", purpose: "SALE", status: "AVAILABLE", neighborhood: "Centro", city: "SP", state: "SP" },
    });
    await prisma.media.createMany({
      data: [
        { organizationId: cenario.organization.id, propertyId: imovel.id, url: "https://x/1.webp", type: "PHOTO" },
        { organizationId: cenario.organization.id, propertyId: imovel.id, url: "https://x/2.jpg", type: "PHOTO" },
      ],
    });

    const resultado = await inventariarFotosLegadas(cenario.organization.id);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.inventario).toEqual({ totalFotos: 2, possivelmenteJaProcessadas: 1, possivelmenteLegadas: 1 });
    }
  });

  test("reprocessamento real é sempre recusado nesta fase (LEGACY_REPROCESS_ENABLED ausente)", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;

    const resultado = await reprocessarFotosLegadas(cenario.organization.id, cenario.organization.slug);
    expect(resultado.ok).toBe(false);
    if (!resultado.ok) expect(resultado.erro).toContain("desabilitado");
  });

  test("mesmo com LEGACY_REPROCESS_ENABLED=true e confirmação certa, nenhum reprocessamento real acontece ainda (ponto de extensão não implementado)", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    process.env.LEGACY_REPROCESS_ENABLED = "true";

    const resultado = await reprocessarFotosLegadas(cenario.organization.id, cenario.organization.slug);
    expect(resultado.ok).toBe(false);
  });
});

describe("Fase 120-E — inventário de objetos órfãos (todo o bucket, só leitura)", () => {
  let cenario: Cenario | undefined;
  let operadorId: string | undefined;

  afterEach(async () => {
    mockAuth.mockReset();
    s3mock.__setObjetosFake([]);
    if (operadorId) await destruirPlatformOperator(operadorId);
    if (cenario) await cenario.destruir();
    cenario = undefined;
    operadorId = undefined;
  });

  test("classifica objeto de organização existente sem referência (confiança média) e de organização inexistente (alta confiança)", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;

    const antigo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    s3mock.__setObjetosFake([
      { Key: `${cenario.organization.id}/imoveis/sem-referencia.webp`, Size: 100, LastModified: antigo },
      { Key: `organizacao-inexistente-xyz/imoveis/orfao.webp`, Size: 200, LastModified: antigo },
    ]);

    const resultado = await inventariarObjetosOrfaos();
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.relatorio.totalObjetosVarridos).toBe(2);
      expect(resultado.relatorio.altaConfianca.map((o) => o.key)).toEqual([
        "organizacao-inexistente-xyz/imoveis/orfao.webp",
      ]);
      expect(resultado.relatorio.mediaConfianca.map((o) => o.key)).toEqual([
        `${cenario.organization.id}/imoveis/sem-referencia.webp`,
      ]);
    }
  });

  test("nunca classifica como órfão um objeto referenciado por Media real", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const imovel = await prisma.property.create({
      data: { organizationId: cenario.organization.id, title: "Teste", type: "Apartamento", purpose: "SALE", status: "AVAILABLE", neighborhood: "Centro", city: "SP", state: "SP" },
    });
    const chave = `${cenario.organization.id}/imoveis/em-uso.webp`;
    await prisma.media.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: imovel.id,
        url: `https://midia-teste-mock.example/pub/${chave}`,
        type: "PHOTO",
      },
    });

    const antigo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    s3mock.__setObjetosFake([{ Key: chave, Size: 100, LastModified: antigo }]);

    const resultado = await inventariarObjetosOrfaos();
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.relatorio.altaConfianca).toEqual([]);
      expect(resultado.relatorio.mediaConfianca).toEqual([]);
    }
  });

  // Fase 120-finalização — materiais de apresentação (pasta "materiais")
  // também passaram a ser cruzados, não só Media (pasta "imoveis").
  test("nunca classifica como órfão um objeto referenciado por PropertyPresentationMaterial real", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const imovel = await prisma.property.create({
      data: { organizationId: cenario.organization.id, title: "Teste", type: "Apartamento", purpose: "SALE", status: "AVAILABLE", neighborhood: "Centro", city: "SP", state: "SP" },
    });
    const chave = `${cenario.organization.id}/materiais/book.pdf`;
    await prisma.propertyPresentationMaterial.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: imovel.id,
        name: "Book",
        url: `https://midia-teste-mock.example/pub/${chave}`,
        mimeType: "application/pdf",
      },
    });

    const antigo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    s3mock.__setObjetosFake([{ Key: chave, Size: 100, LastModified: antigo }]);

    const resultado = await inventariarObjetosOrfaos();
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.relatorio.altaConfianca).toEqual([]);
      expect(resultado.relatorio.mediaConfianca).toEqual([]);
    }
  });
});
