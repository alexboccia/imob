import { describe, test, expect, afterEach, vi } from "vitest";

// Fase 126 (preparação da Imobiliária Demo) — mock do pacote `resend`
// (nunca a aplicação real), mesmo espírito dos mocks de SDK já usados
// no projeto (`@aws-sdk/client-s3` em r2-media.test.ts) — captura as
// chamadas em memória, nunca acessa a API real.
const enviosReais = vi.hoisted(() => [] as { from: string; to: string }[]);

vi.mock("resend", () => ({
  Resend: class {
    emails = {
      send: vi.fn(async (args: { from: string; to: string }) => {
        enviosReais.push({ from: args.from, to: args.to });
        return { data: { id: "fake-id" }, error: null };
      }),
    };
  },
}));

import { prisma } from "@/lib/prisma";
import { criarCenario } from "@/test/fixtures";
import { enviarEmailContato } from "@/lib/email";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

describe("Fase 126 — organização demo nunca dispara e-mail real", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    vi.stubEnv("RESEND_API_KEY", "");
    vi.unstubAllEnvs();
    enviosReais.length = 0;
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  test("organização comum: e-mail de contato é enviado normalmente", async () => {
    vi.stubEnv("RESEND_API_KEY", "chave-fake-de-teste");
    vi.stubEnv("RESEND_FROM_EMAIL", "contato@teste.example");

    const cenario = await criarCenario();
    cenarios.push(cenario);

    await enviarEmailContato({
      organizationId: cenario.organization.id,
      para: "destino@teste.example",
      nomeLead: "Lead de Teste",
      emailLead: "lead@teste.example",
      telefoneLead: null,
      mensagem: "Mensagem de teste",
    });

    expect(enviosReais).toHaveLength(1);
    expect(enviosReais[0].to).toBe("destino@teste.example");
  });

  test("organização demo (isDemo=true): e-mail de contato NUNCA é enviado, mesmo com RESEND_API_KEY configurada", async () => {
    vi.stubEnv("RESEND_API_KEY", "chave-fake-de-teste");
    vi.stubEnv("RESEND_FROM_EMAIL", "contato@teste.example");

    const cenario = await criarCenario();
    cenarios.push(cenario);
    await prisma.organization.update({
      where: { id: cenario.organization.id },
      data: { isDemo: true },
    });

    await enviarEmailContato({
      organizationId: cenario.organization.id,
      para: "destino@teste.example",
      nomeLead: "Lead Fictício",
      emailLead: "lead-ficticio@teste.example",
      telefoneLead: null,
      mensagem: "Mensagem de teste",
    });

    expect(enviosReais).toHaveLength(0);
  });

  test("isDemo nasce false por padrão em organizações já existentes/novas (sem backfill inesperado)", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);

    const organizacao = await prisma.organization.findUniqueOrThrow({
      where: { id: cenario.organization.id },
      select: { isDemo: true },
    });
    expect(organizacao.isDemo).toBe(false);
  });
});
