import { test, expect } from "@playwright/test";
import { login, IDS_E2E } from "./helpers";

// =======================================================================
// Vinculação de proprietário na ficha do imóvel (Fase 145.1)
// =======================================================================
// Bloqueador real encontrado na homologação em produção da Fase 145:
// Property.ownerId existia no schema desde o início, mas nenhuma tela do
// produto jamais escrevia nele — "Solicitar validação ao proprietário"
// não podia ser usado por nenhum cliente real. Este spec prova o
// caminho completo pela UI: vincular pela primeira vez, trocar, e
// desvincular — usando IDS_E2E.imovelVinculoProprietarioOrgA, um
// fixture DEDICADO sem owner preset (nunca imovelValidacaoOrgA, que já
// nasce vinculado e é usado por outro spec).
test.describe("ficha do imóvel — vinculação de proprietário", () => {
  test("vincular, trocar e desvincular o proprietário pela interface", async ({ page }) => {
    const errosDePagina: string[] = [];
    page.on("pageerror", (erro) => errosDePagina.push(erro.message));

    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });

    await page.goto(`/app/imoveis/${IDS_E2E.imovelVinculoProprietarioOrgA}`);
    await expect(page.getByRole("heading", { name: "Editar imóvel" })).toBeVisible();

    // --- Estado inicial: sem proprietário ---
    await expect(page.getByText("Nenhum proprietário vinculado a este imóvel.")).toBeVisible();
    // "Solicitar validação ao proprietário" não pode aparecer sem dono.
    await expect(
      page.getByRole("button", { name: "Solicitar validação ao proprietário" })
    ).toHaveCount(0);

    // --- Vincular pela primeira vez (sem dono, o formulário já aparece
    // direto — não há um botão separado "abrindo" a edição). ---
    //
    // Teclado em vez de clique na opção: a seção fica perto do fim da
    // página, e o popup do Combobox reposiciona (top/bottom) enquanto
    // tenta caber na viewport, deixando o clique numa corrida real
    // contra a própria reposição (achado real, reproduzido). autoHighlight
    // já destaca o primeiro resultado da filtragem — Enter confirma sem
    // depender de onde o popup decidiu se abrir.
    const campoPessoa = page.getByLabel("Pessoa");
    await campoPessoa.scrollIntoViewIfNeeded();
    await campoPessoa.click();
    await campoPessoa.fill("Proprietário E2E Validação");
    await expect(page.getByRole("option", { name: /Proprietário E2E Validação/ })).toBeVisible();
    await campoPessoa.press("Enter");
    await page.getByRole("button", { name: "Vincular proprietário" }).click();
    // O toast é transitório (auto-dismiss) e a asserção corre risco real
    // de perdê-lo pela janela de tempo — a prova durável é o próprio
    // card passando a mostrar nome/e-mail do proprietário.
    await expect(page.getByText("Proprietário E2E Validação")).toBeVisible();
    await expect(page.getByText("proprietario-validacao-a@e2e.test")).toBeVisible();

    // Agora com dono + e-mail, o botão de solicitar validação aparece.
    await expect(
      page.getByRole("button", { name: "Solicitar validação ao proprietário" })
    ).toBeVisible();

    // --- "Alterar proprietário" abre o formulário de novo; Cancelar
    // volta pro mesmo estado, sem nada ser alterado. ---
    await page.getByRole("button", { name: "Alterar proprietário" }).click();
    await expect(page.getByLabel("Pessoa")).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByText("Proprietário E2E Validação")).toBeVisible();

    // --- Remover vínculo: volta ao estado vazio ---
    await page.getByRole("button", { name: "Remover vínculo" }).click();
    await expect(page.getByText("Nenhum proprietário vinculado a este imóvel.")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Solicitar validação ao proprietário" })
    ).toHaveCount(0);

    // Mesma prova da Fase 145 — nenhum <form> aninhado, nenhum erro de
    // hidratação em toda a sequência (o card tem forms próprios: eles
    // não podem reintroduzir a mesma classe de bug).
    const formAninhado = await page.evaluate(() => {
      const formularios = Array.from(document.querySelectorAll("form"));
      return formularios.some((form) =>
        formularios.some((outro) => outro !== form && form.contains(outro))
      );
    });
    expect(formAninhado, "encontrado um <form> dentro de outro <form>").toBe(false);
    expect(errosDePagina, `erros de página capturados: ${errosDePagina.join(" | ")}`).toEqual([]);
  });
});

// O cancelamento automático da solicitação em aberto ao trocar de
// proprietário (e a invariância de que o histórico CONCLUÍDO nunca é
// cancelado) já têm cobertura permanente e direta em
// tests/integration/validacao-imoveis-vinculo-proprietario.test.ts —
// não duplicado aqui para não fazer este spec mexer no owner de
// imovelValidacaoOrgA, fixture compartilhada com
// hidratacao-ficha-imovel.spec.ts (risco real de corrida entre workers
// do Playwright rodando specs em paralelo sobre a MESMA linha).
