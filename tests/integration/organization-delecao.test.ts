import { describe, test, expect, afterEach, vi } from "vitest";

// Fase 122-A (AUD-121-004) — a auditoria da Fase 121 encontrou a operação
// mais destrutiva do sistema (exclusão definitiva de uma organização, com
// cascata completa de dados) sem teste de integração DEDICADO: o único
// exercício indireto vivia em tests/integration/storage-cleanup.test.ts,
// focado na tarefa de limpeza de storage, não na correção da própria
// exclusão. Este arquivo cobre a exclusão em si: autorização, confirmação
// por slug, cascata por tipo de dado, preservação de User, rollback em
// falha intermediária, idempotência, isolamento multi-tenant e o outbox
// de retenção — mesmo padrão de mock de requirePlatformOperator já
// estabelecido em tests/integration/organization-domain.test.ts.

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
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (destino: string) => {
    throw new Error(`redirect:${destino}`);
  },
}));

import { prisma, prismaPlatform } from "@/lib/prisma";
import {
  criarCenario,
  criarPlatformOperator,
  destruirPlatformOperator,
  criarImovel,
  criarPessoa,
} from "@/test/fixtures";
import { deletarOrganization } from "@/app/platform/organizations/[id]/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function autenticarComoOperador(role: "SUPER_ADMIN" | "PLATFORM_ADMIN" | "PLATFORM_SUPPORT" = "SUPER_ADMIN") {
  const operador = await criarPlatformOperator({ role });
  mockAuth.mockResolvedValue({
    user: { platformOperatorId: operador.id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  return operador;
}

// Fase 123 (homologação) — achado real: o afterEach original fazia
// `platformStorageCleanupTask.deleteMany({})` SEM where, apagando a
// tabela inteira (ela é global, não tenant-scoped — ver src/lib/prisma.ts).
// Com `fileParallelism: true` (vitest.config.ts) este arquivo roda em
// paralelo com tests/integration/storage-cleanup.test.ts contra o MESMO
// banco de teste, e o afterEach de um arquivo apagava a tarefa que o
// outro tinha acabado de criar e ainda não tinha verificado — flake
// comprovado ao rodar os dois arquivos juntos (passa isolado, falha
// junto). Corrigido rastreando os organizationId reais que ESTE arquivo
// cria, e limitando a limpeza a eles.
const organizationIdsComTarefaCriada: string[] = [];

// A action termina com redirect() em sucesso — mockado pra lançar, como
// o Next real faz. O helper absorve isso e devolve o mesmo formato de
// ActionState que os demais testes desta suíte usam.
async function excluir(organizationId: string, slugDigitado: string) {
  organizationIdsComTarefaCriada.push(organizationId);
  const fd = new FormData();
  fd.set("confirmacao", slugDigitado);
  try {
    return await deletarOrganization(organizationId, ESTADO_INICIAL_ACAO, fd);
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    if (!mensagem.startsWith("redirect:")) throw erro;
    return { success: true } as ReturnType<typeof deletarOrganization> extends Promise<infer T> ? T : never;
  }
}

describe("Fase 122-A — exclusão definitiva de organização (deletarOrganization)", () => {
  const operadores: string[] = [];
  const cenariosAbertos: Cenario[] = [];

  afterEach(async () => {
    mockAuth.mockReset();
    while (operadores.length) await destruirPlatformOperator(operadores.pop()!);
    // Cenários cuja organização já foi apagada pela própria action não
    // podem ser destruídos de novo (destruir() tentaria apagar o que já
    // não existe) — cada teste decide explicitamente se chama destruir().
    cenariosAbertos.length = 0;
    if (organizationIdsComTarefaCriada.length) {
      await prismaPlatform.platformStorageCleanupTask.deleteMany({
        where: { organizationId: { in: organizationIdsComTarefaCriada } },
      });
      organizationIdsComTarefaCriada.length = 0;
    }
  });

  function novoOperador(role: "SUPER_ADMIN" | "PLATFORM_ADMIN" | "PLATFORM_SUPPORT" = "SUPER_ADMIN") {
    return autenticarComoOperador(role).then((op) => {
      operadores.push(op.id);
      return op;
    });
  }

  test("A) exclusão autorizada: Super Admin + slug correto apaga a organização e cria a tarefa de limpeza", async () => {
    const cenario = await criarCenario();
    await novoOperador("SUPER_ADMIN");

    const estado = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(estado.success).toBe(true);

    const organizacao = await prisma.organization.findUnique({ where: { id: cenario.organization.id } });
    expect(organizacao).toBeNull();

    const tarefa = await prismaPlatform.platformStorageCleanupTask.findUnique({
      where: { idempotencyKey: `organization-deleted:${cenario.organization.id}` },
    });
    expect(tarefa).not.toBeNull();
    expect(tarefa?.status).toBe("PENDENTE");
    expect(tarefa?.prefix).toBe(`${cenario.organization.id}/`);
    expect(tarefa?.eligibleAt.getTime()).toBeGreaterThan(Date.now() + 29 * 24 * 60 * 60 * 1000);

    // A identidade de login SOBREVIVE — só o vínculo com a organização
    // desaparece (ver comentário da própria action: "User nunca é
    // apagado").
    const usuario = await prisma.user.findUnique({ where: { id: cenario.usuario.id } });
    expect(usuario).not.toBeNull();
    await prisma.user.delete({ where: { id: cenario.usuario.id } });
  });

  test("B) exclusão NÃO autorizada: operador sem papel de Super Admin não apaga nada", async () => {
    const cenario = await criarCenario();
    cenariosAbertos.push(cenario);
    await novoOperador("PLATFORM_SUPPORT");

    const estado = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(estado.success).toBe(false);

    const organizacao = await prisma.organization.findUnique({ where: { id: cenario.organization.id } });
    expect(organizacao).not.toBeNull();
    await cenario.destruir();
  });

  test("C) exclusão NÃO autorizada: sem sessão válida, redireciona para o login e não apaga nada", async () => {
    const cenario = await criarCenario();
    mockAuth.mockResolvedValue(null);
    const fd = new FormData();
    fd.set("confirmacao", cenario.organization.slug);

    await expect(deletarOrganization(cenario.organization.id, ESTADO_INICIAL_ACAO, fd)).rejects.toThrow(
      "redirect:/platform/login"
    );

    const organizacao = await prisma.organization.findUnique({ where: { id: cenario.organization.id } });
    expect(organizacao).not.toBeNull();
    await cenario.destruir();
  });

  test("D) organização inexistente: recusa genérica, sem erro não tratado", async () => {
    await novoOperador();
    const estado = await excluir("cmzzzzzzzzzzzzzzzzzzzzzzz", "qualquer-coisa");
    expect(estado.success).toBe(false);
    expect(estado.message).toMatch(/não encontrada/i);
  });

  test("E) confirmação com slug incorreto não apaga nada", async () => {
    const cenario = await criarCenario();
    cenariosAbertos.push(cenario);
    await novoOperador();

    const estado = await excluir(cenario.organization.id, "slug-errado");
    expect(estado.success).toBe(false);

    const organizacao = await prisma.organization.findUnique({ where: { id: cenario.organization.id } });
    expect(organizacao).not.toBeNull();
    await cenario.destruir();
  });

  test("F) organização com usuários, imóveis, clientes, negociações e materiais — tudo é apagado em cascata, sem erro de FK", async () => {
    const cenario = await criarCenario({ modulos: ["core", "properties", "crm"] });
    await novoOperador();

    const imovel = await criarImovel({ organizationId: cenario.organization.id });
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id });
    const interesse = await prisma.propertyInterest.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: imovel.id,
        personId: pessoa.id,
        stage: "WON",
        commissionValue: 1000,
      },
    });
    const participante = await prisma.propertyInterestParticipant.create({
      data: {
        organizationId: cenario.organization.id,
        propertyInterestId: interesse.id,
        memberId: cenario.membro.id,
        allocationValue: 1000,
      },
    });
    await prisma.propertyInterestParticipantPayment.create({
      data: { organizationId: cenario.organization.id, participantId: participante.id, amount: 500, paidAt: new Date() },
    });
    await prisma.propertyInterestOffer.create({
      data: { organizationId: cenario.organization.id, propertyInterestId: interesse.id, amount: 1000, side: "CLIENT" },
    });
    await prisma.propertyPresentationMaterial.create({
      data: {
        organizationId: cenario.organization.id,
        propertyId: imovel.id,
        name: "Book",
        url: `https://pub-teste.r2.dev/${cenario.organization.id}/materiais/22222222-2222-4222-8222-222222222222.pdf`,
        mimeType: "application/pdf",
        sortOrder: 0,
      },
    });

    const estado = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(estado.success).toBe(true);

    // Cada tabela filha foi varrida — nenhuma linha órfã sobrevive à
    // organização (a própria ausência de erro de FK já prova a ordem
    // correta; as contagens abaixo provam que não é só "não travou", é
    // "realmente apagou").
    expect(await prismaPlatform.property.count({ where: { organizationId: cenario.organization.id } })).toBe(0);
    expect(await prismaPlatform.person.count({ where: { organizationId: cenario.organization.id } })).toBe(0);
    expect(await prismaPlatform.propertyInterest.count({ where: { organizationId: cenario.organization.id } })).toBe(0);
    expect(
      await prismaPlatform.propertyInterestParticipant.count({ where: { organizationId: cenario.organization.id } })
    ).toBe(0);
    expect(
      await prismaPlatform.propertyInterestParticipantPayment.count({ where: { organizationId: cenario.organization.id } })
    ).toBe(0);
    expect(
      await prismaPlatform.propertyInterestOffer.count({ where: { organizationId: cenario.organization.id } })
    ).toBe(0);
    expect(
      await prismaPlatform.propertyPresentationMaterial.count({ where: { organizationId: cenario.organization.id } })
    ).toBe(0);
    expect(
      await prismaPlatform.organizationMember.count({ where: { organizationId: cenario.organization.id } })
    ).toBe(0);

    await prisma.user.delete({ where: { id: cenario.usuario.id } });
  });

  test("G) falha intermediária: idempotencyKey já existente reverte a transação inteira — nada é apagado", async () => {
    const cenario = await criarCenario();
    cenariosAbertos.push(cenario);
    await novoOperador();
    const pessoa = await criarPessoa({ organizationId: cenario.organization.id });

    // Simula uma falha a meio caminho: a MESMA idempotencyKey que a
    // action vai tentar criar já existe (unique constraint), então o
    // create() da tarefa de limpeza lança ANTES de qualquer deleteMany
    // rodar — a transação inteira deve reverter.
    await prismaPlatform.platformStorageCleanupTask.create({
      data: {
        organizationId: cenario.organization.id,
        organizationSlug: cenario.organization.slug,
        prefix: `${cenario.organization.id}/`,
        idempotencyKey: `organization-deleted:${cenario.organization.id}`,
        eligibleAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    const estado = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(estado.success).toBe(false);

    const organizacao = await prisma.organization.findUnique({ where: { id: cenario.organization.id } });
    expect(organizacao).not.toBeNull();
    const pessoaAinda = await prisma.person.findUnique({
      where: { id: pessoa.id, organizationId: cenario.organization.id },
    });
    expect(pessoaAinda).not.toBeNull();

    await cenario.destruir();
  });

  test("H) idempotência da própria exclusão: excluir duas vezes a mesma organização não trava — a segunda recusa genericamente", async () => {
    const cenario = await criarCenario();
    await novoOperador();

    const primeira = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(primeira.success).toBe(true);

    const segunda = await excluir(cenario.organization.id, cenario.organization.slug);
    expect(segunda.success).toBe(false);
    expect(segunda.message).toMatch(/não encontrada/i);

    await prisma.user.delete({ where: { id: cenario.usuario.id } });
  });

  test("I) isolamento multi-tenant: excluir a organização A nunca toca dados da organização B", async () => {
    const orgA = await criarCenario();
    const orgB = await criarCenario();
    cenariosAbertos.push(orgB);
    await novoOperador();

    const imovelB = await criarImovel({ organizationId: orgB.organization.id });
    const pessoaB = await criarPessoa({ organizationId: orgB.organization.id });

    const estado = await excluir(orgA.organization.id, orgA.organization.slug);
    expect(estado.success).toBe(true);

    const organizacaoB = await prisma.organization.findUnique({ where: { id: orgB.organization.id } });
    expect(organizacaoB).not.toBeNull();
    expect(
      await prisma.property.findUnique({ where: { id: imovelB.id, organizationId: orgB.organization.id } })
    ).not.toBeNull();
    expect(
      await prisma.person.findUnique({ where: { id: pessoaB.id, organizationId: orgB.organization.id } })
    ).not.toBeNull();
    expect(
      await prisma.organizationMember.count({ where: { organizationId: orgB.organization.id } })
    ).toBe(1);

    await prisma.user.delete({ where: { id: orgA.usuario.id } });
    await orgB.destruir();
  });
});
