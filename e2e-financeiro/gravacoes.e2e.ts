// GRAVAÇÕES: o mesmo roteiro (mouse e teclado) antes × depois; após cada passo o estado das tabelas tem de ser IGUAL ao
// da referência. Banco recriado antes de cada execução (banco-fase7fin.sh). Um único teste por tela, em sequência.
import { test, expect, type Page } from "@playwright/test";
import { abrir, conferirRef, estadoBanco, paginaDe } from "./comum";
import { extrairCustos, extrairFaturamento, extrairCustoHora } from "./extrair";

const linha = (p: Page, texto: string) => p.locator(".stx-entry, [data-f7-item]").filter({ hasText: texto }).first();
const form = (p: Page) => p.locator("[data-f7-form], .stx-form").first();
// Fase 9 (G1): as exclusões passaram a pedir confirmação. O roteiro clica em "Excluir" e, SE aparecer a confirmação,
// confirma — assim o mesmo roteiro roda no ANTES (sem diálogo) e no DEPOIS, e o estado do banco tem de ser idêntico.
async function confirmarSeHouver(p: Page) {
  const botao = p.locator("[data-f9-confirmar]");
  try { await botao.waitFor({ state: "visible", timeout: 2500 }); } catch { return; }
  await botao.click();
}
async function esperarBanco(passo: string, antes: string) {
  // espera a gravação terminar (estado muda e estabiliza)
  let atual = ""; let ultimo = "";
  for (let i = 0; i < 40; i++) { atual = JSON.stringify(await estadoBanco()); if (atual !== antes && atual === ultimo) break; ultimo = atual; await new Promise((r) => setTimeout(r, 250)); }
  conferirRef(`banco-${passo}`, JSON.parse(atual));
  return atual;
}

test("Custos mensais — gravações", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/?aba=custos");
  let est = JSON.stringify(await estadoBanco());
  conferirRef("banco-00-inicial", JSON.parse(est));

  // 1. novo custo fixo (mouse)
  await page.getByRole("button", { name: "+ Novo custo fixo" }).click();
  await form(page).getByPlaceholder("Ex: Aluguel do galpão").fill("Teste F7 fixo");
  await form(page).locator("select").selectOption("Energia elétrica");
  await form(page).getByPlaceholder("0,00").fill("123,45");
  await page.getByRole("button", { name: "Adicionar fixo" }).click();
  est = await esperarBanco("01-fixo-criado", est);
  await expect(linha(page, "Teste F7 fixo")).toBeVisible();
  conferirRef("tela-custos-apos-criar", await extrairCustos(page));

  // 2. editar (teclado: Enter no valor)
  await linha(page, "Teste F7 fixo").getByTitle("Editar").click();
  await form(page).getByPlaceholder("0,00").fill("200");
  await form(page).getByPlaceholder("0,00").press("Enter");
  est = await esperarBanco("02-fixo-editado", est);

  // 3. pausar / retomar
  await linha(page, "Teste F7 fixo").getByTitle("Pausar (não conta mais nos totais)").click();
  est = await esperarBanco("03-fixo-pausado", est);
  conferirRef("tela-custos-pausado", await extrairCustos(page));
  await linha(page, "Teste F7 fixo").getByTitle("Retomar").click();
  est = await esperarBanco("04-fixo-retomado", est);

  // 4. excluir (Fase 9: com confirmação; a gravação tem de ser a mesma)
  await linha(page, "Teste F7 fixo").getByTitle("Excluir").click(); await confirmarSeHouver(page);
  est = await esperarBanco("05-fixo-excluido", est);

  // 5. validação: vazio não grava; clique duplo grava uma vez
  await page.getByRole("button", { name: "+ Novo custo fixo" }).click();
  await page.getByRole("button", { name: "Adicionar fixo" }).click();
  await page.waitForTimeout(800);
  expect(JSON.stringify(await estadoBanco()), "vazio não grava").toBe(est);
  await form(page).getByPlaceholder("Ex: Aluguel do galpão").fill("Duplo F7");
  await form(page).getByPlaceholder("0,00").fill("10");
  await page.getByRole("button", { name: "Adicionar fixo" }).dblclick();
  est = await esperarBanco("06-duplo-clique", est);

  // 6. pontual com categoria nova (teclado no nome da categoria)
  await page.getByRole("button", { name: "+ Novo custo pontual" }).click();
  await form(page).locator("select").selectOption("__nova__");
  await form(page).getByPlaceholder("Nome da categoria").fill("Categoria F7");
  await form(page).getByPlaceholder("Nome da categoria").press("Enter");
  est = await esperarBanco("07-categoria-nova", est);
  await form(page).getByPlaceholder("Ex: Conserto da fresadora").fill("Pontual F7");
  await form(page).getByPlaceholder("0,00").fill("77,7");
  await form(page).getByPlaceholder("0,00").press("Enter");
  est = await esperarBanco("08-pontual-criado", est);
  await linha(page, "Pontual F7").getByTitle("Editar").click();
  await form(page).getByPlaceholder("0,00").fill("88");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  est = await esperarBanco("09-pontual-editado", est);
  conferirRef("tela-custos-pontual", await extrairCustos(page));
  await linha(page, "Pontual F7").getByTitle("Excluir").click(); await confirmarSeHouver(page);
  await esperarBanco("10-pontual-excluido", est);
  await fechar();
});

test("Faturamento mensal — gravações", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "financeiro");
  await abrir(page, "/?aba=faturamento");
  let est = JSON.stringify(await estadoBanco());

  await page.getByRole("button", { name: "+ Novo lançamento" }).click();
  await form(page).getByPlaceholder("dd/mm/aaaa").fill("05122026");
  await form(page).getByPlaceholder("0,00").fill("1500,5");
  await form(page).getByPlaceholder("Ex: NF 1234 - Cliente X").fill("NF F7");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  est = await esperarBanco("11-receita-criada", est);
  conferirRef("tela-faturamento-apos-criar", await extrairFaturamento(page));

  await linha(page, "NF F7").getByTitle("Editar").click();
  await form(page).getByPlaceholder("0,00").fill("1600");
  await form(page).getByPlaceholder("0,00").press("Enter");
  est = await esperarBanco("12-receita-editada", est);

  await linha(page, "NF F7").getByTitle("Editar").click();
  await form(page).getByPlaceholder("dd/mm/aaaa").fill("10112026");
  await page.getByRole("button", { name: "Salvar alterações" }).click();
  est = await esperarBanco("13-receita-mudou-de-mes", est);
  conferirRef("tela-faturamento-apos-mover", await extrairFaturamento(page));

  await page.locator(".stx-nav-btn").first().or(page.getByRole("button", { name: "Mês anterior" })).click();
  await linha(page, "NF F7").getByTitle("Excluir").click(); await confirmarSeHouver(page);
  est = await esperarBanco("14-receita-excluida", est);

  await page.locator(".stx-nav-btn").last().or(page.getByRole("button", { name: "Próximo mês" })).click();
  await page.getByPlaceholder("Ex: 12").fill("15");
  est = await esperarBanco("15-snapshot-funcionarios", est);
  await page.getByRole("button", { name: "↺ Preencher com dados atuais do sistema" }).click();
  est = await esperarBanco("16-snapshot-preenchido", est);
  conferirRef("tela-faturamento-preenchido", await extrairFaturamento(page));

  await page.getByRole("button", { name: "+ Novo lançamento" }).click();
  await form(page).getByPlaceholder("dd/mm/aaaa").fill("");
  await page.getByRole("button", { name: "Adicionar", exact: true }).click();
  await page.waitForTimeout(800);
  expect(JSON.stringify(await estadoBanco()), "sem data/valor não grava").toBe(est);
  await fechar();
});

test("Custo por hora — gravações", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "custohora");
  await abrir(page, "/custo-hora");
  let est = JSON.stringify(await estadoBanco());
  const per = page.locator(".stx-periodo-row, [data-f7-periodo]").first();
  const original = await per.locator("input").first().inputValue();
  await per.locator("input").first().fill("07:10");
  est = await esperarBanco("17-periodo-alterado", est);
  conferirRef("tela-custohora-periodo", await extrairCustoHora(page));
  await per.locator("input").first().fill(original);
  est = await esperarBanco("18-periodo-restaurado", est);
  const dias = page.getByPlaceholder("22");
  const diasOrig = await dias.inputValue();
  await dias.fill("21");
  est = await esperarBanco("19-dias-uteis", est);
  conferirRef("tela-custohora-dias", await extrairCustoHora(page));
  await dias.fill(diasOrig);
  await esperarBanco("20-dias-restaurado", est);
  await fechar();
});
