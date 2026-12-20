import { describe, test, expect, afterEach, vi } from "vitest";
import type { NextRequest } from "next/server";

vi.mock("resend", () => ({
  Resend: class {
    emails = { send: vi.fn(async () => ({ data: { id: "fake-id" }, error: null })) };
  },
}));

import { criarCenario } from "@/test/fixtures";
import { POST } from "@/app/api/jobs/validacao-imoveis/route";

type Cenario = Awaited<ReturnType<typeof criarCenario>>;

function pedir(headers: Record<string, string> = {}) {
  const requisicao = new Request("http://localhost/api/jobs/validacao-imoveis", {
    method: "POST",
    headers,
  });
  return POST(requisicao as NextRequest);
}

describe("Fase 145 — autenticação da rota de automação /api/jobs/validacao-imoveis", () => {
  const cenarios: Cenario[] = [];

  afterEach(async () => {
    vi.unstubAllEnvs();
    while (cenarios.length) await cenarios.pop()!.destruir();
  });

  test("sem o segredo configurado no ambiente: recusa SEMPRE, mesmo sem header nenhum", async () => {
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "");
    const resposta = await pedir();
    expect(resposta.status).toBe(401);
  });

  test("sem o header x-cron-secret: recusado", async () => {
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "segredo-de-teste-123");
    const resposta = await pedir();
    expect(resposta.status).toBe(401);
  });

  test("com o header errado: recusado", async () => {
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "segredo-de-teste-123");
    const resposta = await pedir({ "x-cron-secret": "segredo-errado" });
    expect(resposta.status).toBe(401);
  });

  test("com um segredo de tamanho diferente do configurado: recusado (sem lançar)", async () => {
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "segredo-de-teste-123");
    const resposta = await pedir({ "x-cron-secret": "curto" });
    expect(resposta.status).toBe(401);
  });

  test("com o header certo: autorizado, processa e devolve um resumo", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "segredo-de-teste-123");

    const resposta = await pedir({ "x-cron-secret": "segredo-de-teste-123" });
    expect(resposta.status).toBe(200);
    const corpo = await resposta.json();
    expect(corpo.ok).toBe(true);
    expect(typeof corpo.organizacoesProcessadas).toBe("number");
    expect(typeof corpo.lembretesEnviados).toBe("number");
    expect(typeof corpo.solicitacoesExpiradas).toBe("number");
  });

  test("resposta nunca vaza o segredo nem detalhes internos no corpo de erro 401", async () => {
    vi.stubEnv("VALIDACAO_IMOVEIS_CRON_SECRET", "segredo-de-teste-123");
    const resposta = await pedir({ "x-cron-secret": "errado" });
    const corpo = await resposta.json();
    expect(JSON.stringify(corpo)).not.toContain("segredo-de-teste-123");
  });
});
