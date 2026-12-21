import { test, expect, type Page } from "@playwright/test";
import { ORG_A, login } from "./helpers";

// =======================================================================
// Exploração inteligente de imóveis no site público (Fase 146)
// =======================================================================
// Nasce DESLIGADA (mesma convenção da Fase 145) — por isso cada teste
// que liga a funcionalidade SEMPRE desliga de novo no final (try/
// finally), pra devolver a Org A exatamente como os outros specs
// esperam encontrá-la: nenhuma seção nova na Home deles.
const BASE = `/${ORG_A.slug}`;

const CATEGORIAS_ROTULO: Record<string, string> = {
  bairros: "Bairros",
  condominios: "Condomínios",
  cidades: "Cidades",
  tipos: "Tipos de imóvel",
};

async function definirExploracao(
  page: Page,
  opcoes: { ativar: boolean; categorias?: string[] }
) {
  await page.goto("/app/configuracoes");
  await page.waitForLoadState("networkidle");
  await page.getByText("Exibir exploração de imóveis no site público").scrollIntoViewIfNeeded();

  const switches = page.getByRole("switch");
  const switchExploracao = switches.nth((await switches.count()) - 1); // último switch: desta seção
  const estaAtivo = (await switchExploracao.getAttribute("aria-checked")) === "true";
  if (estaAtivo !== opcoes.ativar) await switchExploracao.click();

  if (opcoes.ativar && opcoes.categorias) {
    for (const categoria of opcoes.categorias) {
      // O `id` que passamos ao Checkbox (Base UI) vai pro <input> nativo
      // OCULTO que sincroniza o form, não pro <span role="checkbox">
      // visível e clicável — por isso o alvo certo é por papel/nome
      // acessível, nunca por id.
      const checkbox = page.getByRole("checkbox", { name: CATEGORIAS_ROTULO[categoria] });
      const marcado = (await checkbox.getAttribute("aria-checked")) === "true";
      if (!marcado) await checkbox.click();
    }
  }

  const botoesSalvar = page.getByRole("button", { name: "Salvar" });
  await botoesSalvar.nth((await botoesSalvar.count()) - 1).click();
  await page.waitForTimeout(800);
}

test.describe("Exploração de imóveis — configuração e site público", () => {
  test("ativar com Bairros e Cidades mostra a seção na Home, com abas e navegação correta", async ({
    page,
  }) => {
    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });

    try {
      await definirExploracao(page, { ativar: true, categorias: ["bairros", "cidades"] });

      await page.goto(BASE);

      await expect(page.getByRole("heading", { name: "Explore nossos imóveis" })).toBeVisible();
      await expect(page.getByRole("tab", { name: "Bairros" })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(page.getByRole("tab", { name: "Cidades" })).toBeVisible();

      // Clica num chip de bairro e confirma que a navegação preserva
      // bairro+cidade juntos (nunca só o bairro, nunca um dos dois
      // sozinho — ver comentário de contarBairros em
      // exploracao-imoveis.ts).
      const primeiroChip = page.getByRole("tabpanel").getByRole("link").first();
      await primeiroChip.click();
      await page.waitForURL(/\/imoveis\?/);
      const url = new URL(page.url());
      expect(url.pathname).toContain("/imoveis");
      expect(url.searchParams.get("bairro")).not.toBeNull();
      expect(url.searchParams.get("cidade")).not.toBeNull();
    } finally {
      await definirExploracao(page, { ativar: false });
    }
  });

  test("trocar de aba muda a categoria ativa de verdade", async ({ page }) => {
    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });

    try {
      await definirExploracao(page, { ativar: true, categorias: ["bairros", "cidades"] });

      await page.goto(BASE);
      await page.getByRole("tab", { name: "Cidades" }).click();
      await expect(page.getByRole("tab", { name: "Cidades" })).toHaveAttribute(
        "aria-selected",
        "true"
      );
      await expect(page.getByRole("tab", { name: "Bairros" })).toHaveAttribute(
        "aria-selected",
        "false"
      );
    } finally {
      await definirExploracao(page, { ativar: false });
    }
  });

  test("desativada, a seção não existe na Home", async ({ page }) => {
    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });
    await definirExploracao(page, { ativar: false });

    await page.goto(BASE);
    await expect(page.getByRole("heading", { name: "Explore nossos imóveis" })).toHaveCount(0);
  });

  test("ativar sem nenhuma categoria marcada é recusado pela própria tela", async ({ page }) => {
    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });
    // Parte sempre do estado desligado, explicitamente — nunca assume
    // em que estado um teste anterior deixou a organização.
    await definirExploracao(page, { ativar: false });

    await page.goto("/app/configuracoes");
    await page.waitForLoadState("networkidle");
    await page.getByText("Exibir exploração de imóveis no site público").scrollIntoViewIfNeeded();
    const switches = page.getByRole("switch");
    await switches.nth((await switches.count()) - 1).click();

    // "Desativada preserva as categorias marcadas" é a regra correta
    // (ver teste de configuração) — então, pra testar "ativa sem
    // categoria nenhuma", desmarca explicitamente qualquer seleção
    // deixada por um teste anterior, nunca assume que nasce vazia.
    for (const rotulo of Object.values(CATEGORIAS_ROTULO)) {
      const checkbox = page.getByRole("checkbox", { name: rotulo });
      if ((await checkbox.getAttribute("aria-checked")) === "true") await checkbox.click();
    }

    // Sem marcar nenhuma categoria: o aviso aparece e o botão Salvar
    // fica desabilitado — prova client-side, sem round-trip nenhum.
    await expect(
      page.getByText("Selecione ao menos uma categoria para exibir no site público.")
    ).toBeVisible();
    const botoesSalvar = page.getByRole("button", { name: "Salvar" });
    await expect(botoesSalvar.nth((await botoesSalvar.count()) - 1)).toBeDisabled();
  });

  // Item 8 do pedido — larguras obrigatórias de homologação.
  for (const largura of [320, 390, 768, 1024, 1440, 1920]) {
    test(`${largura}px: sem overflow horizontal, abas e chips continuam clicáveis`, async ({
      page,
    }) => {
      await login(page, {
        email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
        senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
      });
      try {
        await definirExploracao(page, { ativar: true, categorias: ["bairros", "cidades"] });

        await page.setViewportSize({ width: largura, height: 900 });
        await page.goto(BASE);
        await expect(page.getByRole("heading", { name: "Explore nossos imóveis" })).toBeVisible();

        const semOverflow = await page.evaluate(
          () => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1
        );
        expect(semOverflow, `overflow horizontal em ${largura}px`).toBe(true);

        await expect(page.getByRole("tab", { name: "Bairros" })).toBeVisible();
        await expect(page.getByRole("tabpanel").getByRole("link").first()).toBeVisible();
      } finally {
        await definirExploracao(page, { ativar: false });
      }
    });
  }
});
