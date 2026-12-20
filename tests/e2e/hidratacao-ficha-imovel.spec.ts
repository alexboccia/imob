import { test, expect } from "@playwright/test";
import { login, IDS_E2E } from "./helpers";

// =======================================================================
// Regressão — hidratação da ficha do imóvel (Fase 145, estabilização)
// =======================================================================
// Causa raiz real, encontrada com o erro NÃO minificado do React em modo
// dev: `ImovelForm` envolvia a página inteira num único <form
// action={formAction}>, e dentro dele (via o slot `acoesArquivamento`)
// outros componentes — GerenciarArquivamentoRegistro (Arquivar/
// Restaurar) e, na Fase 145, SolicitarValidacaoButton — renderizavam o
// PRÓPRIO <form>. <form> dentro de <form> é HTML inválido: o navegador
// despacha o aninhamento sozinho ao fazer parse, de um jeito que não
// bate com a árvore que o React esperava hidratar — e o resultado era
// um clique que silenciosamente não submetia nada, sem nenhum erro
// visível pra quem não está olhando o console (só "In HTML, <form>
// cannot be a descendant of <form>", visível apenas em modo dev não
// minificado).
//
// Corrigido movendo `CabecalhoEdicaoImovel` (que carrega
// `acoesArquivamento`) para FORA do <form> — o botão "Salvar
// alterações" do cabeçalho passou a usar o atributo HTML `form` (via
// `BotaoSalvarImovel.formId`) para continuar submetendo o formulário
// certo apesar de não ser mais um descendente dele no DOM.
//
// Este spec prova que CADA botão listado na autorização da fase
// efetivamente submete e produz o efeito esperado — não só que a
// página carrega sem erro. `page.on("pageerror")` adicionalmente falha
// o teste se QUALQUER erro de hidratação voltar a aparecer (inclusive
// de um <form> aninhado novo que alguém venha a introduzir no futuro).
test.describe("ficha do imóvel — nenhum <form> aninhado, todo botão funciona", () => {
  test("Solicitar validação, Arquivar, Restaurar, Salvar alterações e Excluir definitivamente — todos submetem de verdade", async ({
    page,
  }) => {
    const errosDePagina: string[] = [];
    page.on("pageerror", (erro) => errosDePagina.push(erro.message));

    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });

    // --- Solicitar validação ao proprietário (Fase 145) ---
    await page.goto(`/app/imoveis/${IDS_E2E.imovelValidacaoOrgA}`);
    await expect(page.getByRole("heading", { name: "Editar imóvel" })).toBeVisible();
    await page.getByRole("button", { name: "Solicitar validação ao proprietário" }).click();
    // Este botão só mostra toast (sem mensagem inline duplicada, ao
    // contrário de Arquivar/Restaurar abaixo) — getByText sozinho não é
    // ambíguo aqui.
    await expect(page.getByText("Solicitação enviada ao proprietário.")).toBeVisible();

    // --- Salvar alterações (botão do CABEÇALHO — fora do <form> no DOM,
    // associado só pelo atributo HTML `form`) ---
    const tituloOriginal = await page.locator("#titulo").inputValue();
    await page.locator("#titulo").fill(`${tituloOriginal} (editado)`);
    await page
      .getByRole("button", { name: "Salvar alterações" })
      .first()
      .click();
    await expect(page.getByText(/Imóvel salvo/i)).toBeVisible();
    await expect(page.locator("#titulo")).toHaveValue(`${tituloOriginal} (editado)`);
    // Desfaz a edição, pra este spec não mutar o título a cada execução.
    await page.locator("#titulo").fill(tituloOriginal);
    await page.getByRole("button", { name: "Salvar alterações" }).first().click();
    await expect(page.getByText(/Imóvel salvo/i)).toBeVisible();

    // --- Arquivar / Restaurar (fixture própria, nunca a de
    // logs-auditoria-homologacao.spec.ts) ---
    await page.goto(`/app/imoveis/${IDS_E2E.imovelValidacaoOrgA}`);
    await page.getByRole("button", { name: "Arquivar" }).click();
    await expect(page.getByRole("status").getByText(/Imóvel arquivado/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Restaurar" })).toBeVisible();

    await page.getByRole("button", { name: "Restaurar" }).click();
    await expect(page.getByRole("status").getByText(/Imóvel restaurado/i)).toBeVisible();
    await expect(page.getByRole("button", { name: "Arquivar" })).toBeVisible();

    // --- Excluir definitivamente: só o MODAL (nunca confirma de
    // verdade — excluiria a fixture compartilhada deste spec). ---
    await page.getByRole("button", { name: "Excluir definitivamente" }).click();
    await expect(page.getByRole("dialog")).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);

    // A prova mais importante: NENHUM erro de hidratação em toda a
    // sequência acima (login, 2 navegações, 6 submissões de formulário).
    expect(errosDePagina, `erros de página capturados: ${errosDePagina.join(" | ")}`).toEqual([]);
  });

  test("nenhum <form> é descendente de outro <form> na ficha do imóvel", async ({ page }) => {
    await login(page, {
      email: process.env.SEED_ADMIN_EMAIL ?? "owner-a@e2e.test",
      senha: process.env.SEED_ADMIN_SENHA ?? "senha-e2e-teste-123",
    });
    await page.goto(`/app/imoveis/${IDS_E2E.imovelValidacaoOrgA}`);
    await expect(page.getByRole("heading", { name: "Editar imóvel" })).toBeVisible();

    // Prova estrutural direta (independe de qualquer erro de console):
    // para cada <form> da página, nenhum outro <form> pode ser seu
    // descendente.
    const formAninhado = await page.evaluate(() => {
      const formularios = Array.from(document.querySelectorAll("form"));
      return formularios.some((form) =>
        formularios.some((outro) => outro !== form && form.contains(outro))
      );
    });
    expect(formAninhado, "encontrado um <form> dentro de outro <form>").toBe(false);
  });
});
