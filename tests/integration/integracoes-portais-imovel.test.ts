import { describe, test, expect, afterEach, vi } from "vitest";

vi.mock("@/lib/auth", () => ({ auth: vi.fn() }));
vi.mock("next/navigation", () => ({ redirect: vi.fn() }));
vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));

import { criarCenario } from "@/test/fixtures";
import { buscarStatusPortaisDoImovel } from "@/app/app/imoveis/[id]/portais-actions";

// Fase 148 — regressão encontrada pelo próprio CI (E2E): esta função
// roda dentro do MESMO Promise.all que busca o imóvel inteiro pra
// página (src/app/app/imoveis/[id]/page.tsx). Usar findUniqueOrThrow
// aqui derrubava a renderização inteira com um erro não tratado antes
// mesmo do `if (!imovel) notFound()` da página rodar, toda vez que o id
// não existisse (link velho, exclusão concorrente em teste) — convertia
// um 404 limpo num 500.

type Cenario = Awaited<ReturnType<typeof criarCenario>>;
const cenarios: Cenario[] = [];

afterEach(async () => {
  while (cenarios.length) await cenarios.pop()!.destruir();
});

describe("buscarStatusPortaisDoImovel", () => {
  test("imóvel inexistente devolve lista vazia, nunca lança", async () => {
    const cenario = await criarCenario();
    cenarios.push(cenario);

    await expect(
      buscarStatusPortaisDoImovel(cenario.organization.id, "id-que-nao-existe")
    ).resolves.toEqual([]);
  });
});
