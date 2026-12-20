import { describe, test, expect, afterEach, vi } from "vitest";

// Fase 145 (estabilização) — mesmo padrão de mock de `resend` já usado
// em organizacao-demo-email.test.ts: captura envios em memória, nunca
// acessa a API real.
const enviosReais = vi.hoisted(() => [] as { from: string; to: string; subject: string }[]);

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: vi.fn(async (args: { from: string; to: string; subject: string }) => {
        enviosReais.push({ from: args.from, to: args.to, subject: args.subject });
        return { data: { id: "fake-id" }, error: null };
      }),
    };
  },
}));

import { prisma } from "@/lib/prisma";
import { criarCenario, criarImovel, criarPessoa } from "@/test/fixtures";
import { solicitarValidacaoManual } from "@/lib/validacao-imovel/servico";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

// `Property` é tenant-scoped (ver TENANT_SCOPED_MODELS em
// src/lib/prisma.ts) — todo `update` exige organizationId explícito no
// `where`, nunca só o `id`. Helper local em vez de repetir isso em cada
// teste.
async function vincularProprietario(opcoes: {
  organizationId: string;
  propertyId: string;
  ownerId: string;
  archivedAt?: Date;
}) {
  await prisma.property.updateMany({
    where: { id: opcoes.propertyId, organizationId: opcoes.organizationId },
    data: { ownerId: opcoes.ownerId, archivedAt: opcoes.archivedAt },
  });
}

describe("Fase 145 — solicitarValidacaoManual (integração, banco real)", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    enviosReais.length = 0;
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  async function cenarioComOwnerEEmail() {
    vi.stubEnv("RESEND_API_KEY", "chave-fake-de-teste");
    vi.stubEnv("RESEND_FROM_EMAIL", "contato@teste.example");
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Proprietário de Teste",
      email: "dono-teste@example.invalid",
      roles: ["OWNER"],
    });
    return { cenario, dono };
  }

  test("imóvel sem proprietário vinculado é recusado, nada é criado", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const imovel = await criarImovel({ organizationId: cenario.organization.id });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
    const total = await prisma.propertyValidationRequest.count({
      where: { organizationId: cenario.organization.id },
    });
    expect(total).toBe(0);
  });

  test("proprietário sem e-mail cadastrado é recusado", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono Sem Email",
      roles: ["OWNER"],
    });
    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      ownerId: dono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovel.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
  });

  test("imóvel arquivado é recusado", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    const imovelCriado = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
      archivedAt: new Date(),
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(false);
  });

  test("caminho feliz: cria o lote, envia o e-mail (mockado), captura o snapshot certo", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    const imovelCriado = await criarImovel({
      organizationId: cenario.organization.id,
      title: "Apartamento 2 quartos",
      price: 650000,
      bedrooms: 2,
    });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    expect(enviosReais).toHaveLength(1);
    expect(enviosReais[0].to).toBe("dono-teste@example.invalid");

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, propertyId: imovelCriado.id },
    });
    expect(request.status).toBe("AGUARDANDO_PROPRIETARIO");
    expect((request.snapshotDados as Record<string, unknown>).price).toBe(650000);
    expect((request.snapshotDados as Record<string, unknown>).bedrooms).toBe(2);
  });

  test("agrupa OUTROS imóveis do MESMO proprietário no mesmo lote (um e-mail só)", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    const imovel1 = await criarImovel({ organizationId: cenario.organization.id, title: "Imóvel 1" });
    const imovel2 = await criarImovel({ organizationId: cenario.organization.id, title: "Imóvel 2" });
    await prisma.property.updateMany({
      where: { id: { in: [imovel1.id, imovel2.id] }, organizationId: cenario.organization.id },
      data: { ownerId: dono.id },
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovel1.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("unreachable");
    expect(resultado.imoveisIncluidos).toBe(2);
    expect(enviosReais).toHaveLength(1); // um único e-mail para os dois.

    const requests = await prisma.propertyValidationRequest.findMany({
      where: { organizationId: cenario.organization.id },
    });
    expect(requests.map((r) => r.propertyId).sort()).toEqual([imovel1.id, imovel2.id].sort());
    expect(new Set(requests.map((r) => r.batchId)).size).toBe(1); // mesmo lote.
  });

  test("não agrupa imóvel de proprietário DIFERENTE", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    const outroDono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Outro Proprietário",
      email: "outro-dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovelDoDono = await criarImovel({ organizationId: cenario.organization.id });
    const imovelDoOutro = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelDoDono.id,
      ownerId: dono.id,
    });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelDoOutro.id,
      ownerId: outroDono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelDoDono.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("unreachable");
    expect(resultado.imoveisIncluidos).toBe(1);
  });

  test("duplicidade: recusa uma segunda solicitação enquanto a primeira está em aberto", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    const imovelCriado = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
    });

    const primeira = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });
    expect(primeira.ok).toBe(true);

    const segunda = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });
    expect(segunda.ok).toBe(false);

    const total = await prisma.propertyValidationRequest.count({
      where: { organizationId: cenario.organization.id, propertyId: imovelCriado.id },
    });
    expect(total).toBe(1); // nunca um segundo lote para o mesmo imóvel.
  });

  test("falha no envio (sem RESEND_API_KEY): status reflete a falha honestamente, nunca finge que enviou", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovelCriado = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });
    expect(resultado.ok).toBe(true);
    expect(enviosReais).toHaveLength(0);

    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, propertyId: imovelCriado.id },
    });
    expect(request.status).toBe("FALHA_ENVIO");
  });

  test("organização Demo: lote é criado, o e-mail real NUNCA é enviado, mas um link de simulação é devolvido pra permitir homologar o fluxo completo", async () => {
    const { cenario, dono } = await cenarioComOwnerEEmail();
    await prisma.organization.update({
      where: { id: cenario.organization.id },
      data: { isDemo: true },
    });
    const imovelCriado = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    expect(enviosReais).toHaveLength(0); // bloqueado pela Demo, nunca dispara de verdade.
    if (!resultado.ok) throw new Error("inesperado");
    // Fase 145.1 — diferente de uma falha real (ver teste acima, que
    // continua indo pra FALHA_ENVIO): a Demo avança como se tivesse
    // enviado, pra permitir simular resposta + aprovação com dados
    // fictícios.
    expect(resultado.linkSimulacaoDemo).toContain("/validar-imovel/");
    const request = await prisma.propertyValidationRequest.findFirstOrThrow({
      where: { organizationId: cenario.organization.id, propertyId: imovelCriado.id },
    });
    expect(request.status).toBe("AGUARDANDO_PROPRIETARIO");
  });

  test("organização NÃO Demo nunca recebe linkSimulacaoDemo, mesmo quando o envio falha", async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    const cenario = await criarCenario();
    cenarios.push(cenario);
    const dono = await criarPessoa({
      organizationId: cenario.organization.id,
      name: "Dono",
      email: "dono@example.invalid",
      roles: ["OWNER"],
    });
    const imovelCriado = await criarImovel({ organizationId: cenario.organization.id });
    await vincularProprietario({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono.id,
    });

    const resultado = await solicitarValidacaoManual({
      organizationId: cenario.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario.usuario.id,
    });

    expect(resultado.ok).toBe(true);
    if (!resultado.ok) throw new Error("inesperado");
    expect(resultado.linkSimulacaoDemo).toBeUndefined();
  });

  test("isolamento multi-tenant: solicitação de uma organização nunca aparece nas consultas da outra", async () => {
    const { cenario: cenario1, dono: dono1 } = await cenarioComOwnerEEmail();
    const cenario2 = await criarCenario();
    cenarios.push(cenario2);

    const imovelCriado = await criarImovel({ organizationId: cenario1.organization.id });
    await vincularProprietario({
      organizationId: cenario1.organization.id,
      propertyId: imovelCriado.id,
      ownerId: dono1.id,
    });

    await solicitarValidacaoManual({
      organizationId: cenario1.organization.id,
      propertyId: imovelCriado.id,
      actorUserId: cenario1.usuario.id,
    });

    const requestsDaOutraOrg = await prisma.propertyValidationRequest.count({
      where: { organizationId: cenario2.organization.id },
    });
    expect(requestsDaOutraOrg).toBe(0);
  });
});
