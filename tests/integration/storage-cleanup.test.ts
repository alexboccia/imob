import { describe, test, expect, afterEach, vi } from "vitest";

// Mesmo padrão de mock de requirePlatformOperator já estabelecido em
// tests/integration/platform-plans.test.ts — reimplementa a MESMA
// lógica real (sessão mockada + checagem real de PlatformOperator.active
// no Postgres), nunca um atalho que mascararia um bug de autorização.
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

// Mesmo mock de S3/R2 já usado em manutencao-limpar-midias.test.ts e
// r2-media.test.ts — nunca chama o Cloudflare real.
vi.mock("@aws-sdk/client-s3", () => {
  let objetosFake: { Key: string; Size?: number }[] = [];
  const deleteCalls: string[][] = [];
  let falharProximoLote = false;

  class ListObjectsV2Command {
    input: { Bucket: string; Prefix: string; ContinuationToken?: string };
    constructor(input: { Bucket: string; Prefix: string; ContinuationToken?: string }) {
      this.input = input;
    }
  }
  class DeleteObjectsCommand {
    input: { Bucket: string; Delete: { Objects: { Key: string }[] } };
    constructor(input: { Bucket: string; Delete: { Objects: { Key: string }[] } }) {
      this.input = input;
    }
  }
  class S3Client {
    async send(cmd: unknown) {
      if (cmd instanceof ListObjectsV2Command) {
        const contents = objetosFake.filter((o) => o.Key.startsWith(cmd.input.Prefix));
        return { Contents: contents, IsTruncated: false };
      }
      if (cmd instanceof DeleteObjectsCommand) {
        if (falharProximoLote) {
          falharProximoLote = false;
          throw new Error("Falha simulada do R2");
        }
        const chaves = cmd.input.Delete.Objects.map((o) => o.Key);
        deleteCalls.push(chaves);
        objetosFake = objetosFake.filter((o) => !chaves.includes(o.Key));
        return {};
      }
      throw new Error("Comando S3 não mockado: " + (cmd as { constructor: { name: string } }).constructor.name);
    }
  }

  return {
    S3Client,
    ListObjectsV2Command,
    DeleteObjectsCommand,
    __setObjetosFake: (objetos: typeof objetosFake) => {
      objetosFake = objetos;
    },
    __getDeleteCalls: () => deleteCalls,
    __resetCalls: () => {
      deleteCalls.length = 0;
      objetosFake = [];
    },
    __falharProximoLote: () => {
      falharProximoLote = true;
    },
  };
});

import { prisma, prismaPlatform } from "@/lib/prisma";
import { criarCenario, criarPlatformOperator, destruirPlatformOperator } from "@/test/fixtures";
import { deletarOrganization } from "@/app/platform/organizations/[id]/actions";
import { visualizarTarefaLimpeza, processarTarefaLimpeza } from "@/app/platform/storage-cleanup/actions";
import { ESTADO_INICIAL_ACAO } from "@/lib/action-result";

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const s3mock = (await import("@aws-sdk/client-s3")) as any;

process.env.R2_BUCKET_NAME = "bucket-teste-mock";
process.env.R2_PUBLIC_URL = "https://midia-teste-mock.example/pub";
process.env.R2_ACCOUNT_ID = "conta-teste-mock";
process.env.R2_ACCESS_KEY_ID = "access-key-teste-mock";
process.env.R2_SECRET_ACCESS_KEY = "secret-key-teste-mock";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

async function autenticarComoOperador(role: "SUPER_ADMIN" | "PLATFORM_ADMIN" = "SUPER_ADMIN") {
  const operador = await criarPlatformOperator({ role });
  mockAuth.mockResolvedValue({
    user: { platformOperatorId: operador.id },
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
  } as any);
  return operador;
}

async function excluirOrganizacao(cenario: Cenario) {
  const fd = new FormData();
  fd.set("confirmacao", cenario.organization.slug);
  try {
    return await deletarOrganization(cenario.organization.id, ESTADO_INICIAL_ACAO, fd);
  } catch (erro) {
    const mensagem = erro instanceof Error ? erro.message : String(erro);
    if (!mensagem.startsWith("redirect:")) throw erro;
    return { success: true } as const;
  }
}

describe("Fase 120-D — outbox de limpeza de storage na exclusão de organização", () => {
  let cenario: Cenario | undefined;
  let operadorId: string | undefined;

  afterEach(async () => {
    mockAuth.mockReset();
    s3mock.__resetCalls();
    if (operadorId) await destruirPlatformOperator(operadorId);
    // Fase 123 (homologação) — achado real: `deleteMany({})` sem where
    // apagava a tabela TODA (ela é global, não tenant-scoped). Com
    // `fileParallelism: true` (vitest.config.ts), este arquivo roda em
    // paralelo com tests/integration/organization-delecao.test.ts contra
    // o MESMO banco de teste — o afterEach de um apagava a tarefa que o
    // outro tinha acabado de criar, antes da verificação dele rodar.
    // Comprovado: a suíte combinada falhava, cada arquivo isolado
    // passava. Corrigido escopando por `cenario.organization.id`, nunca
    // a tabela inteira.
    if (cenario) {
      await prismaPlatform.platformStorageCleanupTask.deleteMany({
        where: { organizationId: cenario.organization.id },
      });
    }
    cenario = undefined;
    operadorId = undefined;
  });

  test("excluir a organização cria exatamente uma tarefa PENDENTE, com prefixo e elegibilidade em 30 dias", async () => {
    cenario = await criarCenario();
    const operador = await autenticarComoOperador();
    operadorId = operador.id;

    const antes = Date.now();
    const resultado = await excluirOrganizacao(cenario);
    expect(resultado.success).toBe(true);

    const tarefa = await prismaPlatform.platformStorageCleanupTask.findUniqueOrThrow({
      where: { idempotencyKey: `organization-deleted:${cenario.organization.id}` },
    });
    expect(tarefa.status).toBe("PENDENTE");
    expect(tarefa.organizationSlug).toBe(cenario.organization.slug);
    expect(tarefa.prefix).toBe(`${cenario.organization.id}/`);

    const diasAte = (tarefa.eligibleAt.getTime() - antes) / (24 * 60 * 60 * 1000);
    expect(diasAte).toBeGreaterThan(29.9);
    expect(diasAte).toBeLessThan(30.1);

    // A organização de fato não existe mais.
    expect(await prisma.organization.findUnique({ where: { id: cenario.organization.id } })).toBeNull();

    // Limpeza manual (não dá pra usar cenario.destruir(): ela tentaria
    // apagar a Organization de novo, que já não existe).
    await prisma.planLimit.deleteMany({ where: { planId: cenario.plano.id } });
    await prisma.planModule.deleteMany({ where: { planId: cenario.plano.id } });
    await prisma.plan.delete({ where: { id: cenario.plano.id } });
    await prisma.user.delete({ where: { id: cenario.usuario.id } });
  });
});

describe("Fase 120-D — processamento manual (visualizarTarefaLimpeza / processarTarefaLimpeza)", () => {
  let operadorId: string | undefined;

  afterEach(async () => {
    mockAuth.mockReset();
    s3mock.__resetCalls();
    if (operadorId) await destruirPlatformOperator(operadorId);
    // Fase 123 (homologação) — mesmo motivo do describe acima: escopado
    // por organizationId (sempre "org-ja-excluida" neste bloco, ver
    // criarTarefa abaixo) em vez de apagar a tabela inteira.
    await prismaPlatform.platformStorageCleanupTask.deleteMany({
      where: { organizationId: "org-ja-excluida" },
    });
    operadorId = undefined;
  });

  async function criarTarefa(opcoes: {
    eligibleAt: Date;
    status?: "PENDENTE" | "FALHOU" | "CONCLUIDA" | "EM_PROCESSAMENTO";
    updatedAt?: Date;
  }) {
    return prismaPlatform.platformStorageCleanupTask.create({
      data: {
        organizationId: "org-ja-excluida",
        organizationSlug: "org-ja-excluida",
        prefix: "org-ja-excluida/",
        eligibleAt: opcoes.eligibleAt,
        status: opcoes.status ?? "PENDENTE",
        idempotencyKey: `organization-deleted:org-ja-excluida:${Math.random()}`,
        ...(opcoes.updatedAt ? { updatedAt: opcoes.updatedAt } : {}),
      },
    });
  }

  const DIA_MS = 24 * 60 * 60 * 1000;

  test("dry-run nunca apaga nada, mesmo antes da elegibilidade", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() + 10 * DIA_MS) });
    s3mock.__setObjetosFake([{ Key: "org-ja-excluida/imoveis/1.webp", Size: 1000 }]);

    const resultado = await visualizarTarefaLimpeza(tarefa.id);
    expect(resultado.ok).toBe(true);
    if (resultado.ok) {
      expect(resultado.relatorio.totalObjetos).toBe(1);
      expect(resultado.relatorio.elegivel).toBe(false);
    }
    expect(s3mock.__getDeleteCalls()).toEqual([]);
  });

  test("processamento é bloqueado antes dos 30 dias de retenção, mesmo com confirmação correta", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() + 10 * DIA_MS) });
    s3mock.__setObjetosFake([{ Key: "org-ja-excluida/imoveis/1.webp", Size: 1000 }]);

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(false);
    expect(resultado.message).toContain("30 dias");
    expect(s3mock.__getDeleteCalls()).toEqual([]);
    expect(
      (await prismaPlatform.platformStorageCleanupTask.findUniqueOrThrow({ where: { id: tarefa.id } })).status
    ).toBe("PENDENTE");
  });

  test("confirmação incorreta não processa nada", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS) });

    const fd = new FormData();
    fd.set("confirmacao", "slug-errado");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(false);
    expect(s3mock.__getDeleteCalls()).toEqual([]);
  });

  test("papel sem permissão de Super Admin não processa", async () => {
    const operador = await autenticarComoOperador("PLATFORM_ADMIN");
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS) });

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(false);
    expect(s3mock.__getDeleteCalls()).toEqual([]);
  });

  test("elegível + confirmação correta remove os objetos de fato e marca CONCLUIDA", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS) });
    s3mock.__setObjetosFake([
      { Key: "org-ja-excluida/imoveis/1.webp", Size: 1000 },
      { Key: "org-ja-excluida/hero/2.webp", Size: 2000 },
    ]);

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(true);

    const chavesRemovidas = s3mock.__getDeleteCalls().flat();
    expect(chavesRemovidas.sort()).toEqual(["org-ja-excluida/hero/2.webp", "org-ja-excluida/imoveis/1.webp"]);

    const atualizada = await prismaPlatform.platformStorageCleanupTask.findUniqueOrThrow({
      where: { id: tarefa.id },
    });
    expect(atualizada.status).toBe("CONCLUIDA");
    expect(atualizada.attempts).toBe(1);
  });

  test("idempotente: reprocessar uma tarefa já CONCLUIDA não é permitido (evita reexecução sem necessidade)", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS), status: "CONCLUIDA" });

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(false);
    expect(s3mock.__getDeleteCalls()).toEqual([]);
  });

  test("concorrência: tarefa já EM_PROCESSAMENTO não é roubada por outra chamada", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS), status: "EM_PROCESSAMENTO" });

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(false);
    expect(resultado.message).toContain("já está sendo processada");
    expect(s3mock.__getDeleteCalls()).toEqual([]);
  });

  test("recuperação de falha: tarefa travada em EM_PROCESSAMENTO há mais de 10 minutos pode ser retomada", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    // Simula um processo que travou a tarefa e morreu antes de concluir
    // — updatedAt bem no passado, muito além do limiar de trava expirada.
    const tarefa = await criarTarefa({
      eligibleAt: new Date(Date.now() - DIA_MS),
      status: "EM_PROCESSAMENTO",
      updatedAt: new Date(Date.now() - 20 * 60 * 1000),
    });
    s3mock.__setObjetosFake([{ Key: "org-ja-excluida/imoveis/1.webp", Size: 1000 }]);

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(true);
    expect(
      (await prismaPlatform.platformStorageCleanupTask.findUniqueOrThrow({ where: { id: tarefa.id } })).status
    ).toBe("CONCLUIDA");
  });

  test("tarefa FALHOU pode ser reprocessada com sucesso (retentativa)", async () => {
    const operador = await autenticarComoOperador();
    operadorId = operador.id;
    const tarefa = await criarTarefa({ eligibleAt: new Date(Date.now() - DIA_MS), status: "FALHOU" });
    s3mock.__setObjetosFake([{ Key: "org-ja-excluida/imoveis/1.webp", Size: 1000 }]);

    const fd = new FormData();
    fd.set("confirmacao", "org-ja-excluida");
    const resultado = await processarTarefaLimpeza(tarefa.id, ESTADO_INICIAL_ACAO, fd);
    expect(resultado.success).toBe(true);
    expect(
      (await prismaPlatform.platformStorageCleanupTask.findUniqueOrThrow({ where: { id: tarefa.id } })).status
    ).toBe("CONCLUIDA");
  });
});
