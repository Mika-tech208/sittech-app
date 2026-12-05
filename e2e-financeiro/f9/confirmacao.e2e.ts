// G1: confirmação das exclusões. Para cada tela: (1) cancelar/Esc não grava nada; (2) falha de gravação → mensagem clara,
// diálogo continua aberto, nada muda no banco; (3) duplo clique no "confirmar" → UMA requisição de exclusão; (4) a gravação
// confirmada é a mesma de antes (o registro some do banco; o resto do estado não muda).
import { test, expect, type Page } from "@playwright/test";
import { abrir, paginaDe, rest, estadoBanco } from "../comum";

const dialogo = (p: Page) => p.locator("dialog.px-modal[open]");
const confirmar = (p: Page) => p.locator("[data-f9-confirmar]");
function contar(page: Page, metodo: string, caminho: RegExp) {
  const lista: string[] = [];
  page.on("request", (r) => { if (r.method() === metodo && caminho.test(new URL(r.url()).pathname + new URL(r.url()).search)) lista.push(r.url()); });
  return lista;
}

async function roteiroFinanceiro(page: Page, opts: { aba: string; abrirExclusao: () => Promise<void>; tabela: RegExp; nome: string; consulta: string }) {
  const est0 = JSON.stringify(await estadoBanco());
  // 1. cancelar
  await opts.abrirExclusao();
  await expect(dialogo(page)).toBeVisible();
  await expect(dialogo(page)).toContainText(opts.nome);
  await expect(page.locator("dialog[open] :focus")).toHaveText("Cancelar"); // foco inicial no Cancelar
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  // Esc
  await opts.abrirExclusao();
  await page.keyboard.press("Escape");
  await expect(dialogo(page)).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(JSON.stringify(await estadoBanco()), "cancelar/Esc não grava").toBe(est0);
  // 2. falha de gravação simulada (500 no DELETE)
  await page.route(opts.tabela, (r) => (r.request().method() === "DELETE" ? r.fulfill({ status: 500, contentType: "application/json", body: '{"message":"falha simulada"}' }) : r.continue()));
  await opts.abrirExclusao();
  await confirmar(page).click();
  await expect(dialogo(page).locator(".px-alert--critical")).toContainText("Nada foi excluído");
  await expect(dialogo(page)).toBeVisible();
  expect(JSON.stringify(await estadoBanco()), "falha não grava").toBe(est0);
  await page.unroute(opts.tabela);
  await page.getByRole("button", { name: "Cancelar" }).click();
  // 3+4. duplo clique → uma exclusão; registro some
  const deletes = contar(page, "DELETE", opts.tabela);
  await opts.abrirExclusao();
  await confirmar(page).dblclick();
  await expect(dialogo(page)).toHaveCount(0);
  await page.waitForTimeout(800);
  expect(deletes.length, "duplo clique = 1 DELETE").toBe(1);
  const restante = await rest<unknown[]>(opts.consulta);
  expect(restante.length, "registro excluído").toBe(0);
}

test("Custos mensais — custo fixo e pontual", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/?aba=custos");
  const linha = (t: string) => page.locator("[data-f7-item]").filter({ hasText: t }).first();
  await roteiroFinanceiro(page, {
    aba: "custos", nome: "Seguro sintético (pausado)", tabela: /\/rest\/v1\/fixed_costs/,
    abrirExclusao: () => linha("Seguro sintético (pausado)").getByTitle("Excluir").click(),
    consulta: "fixed_costs?select=id&descricao=eq.Seguro%20sint%C3%A9tico%20(pausado)",
  });
  await roteiroFinanceiro(page, {
    aba: "custos", nome: "Frete sintético extra", tabela: /\/rest\/v1\/variable_entries/,
    abrirExclusao: () => linha("Frete sintético extra").getByTitle("Excluir").click(),
    consulta: "variable_entries?select=id&descricao=eq.Frete%20sint%C3%A9tico%20extra",
  });
  await fechar();
});

test("Faturamento mensal — lançamento", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/?aba=faturamento");
  const linha = (t: string) => page.locator("[data-f7-item]").filter({ hasText: t }).first();
  await roteiroFinanceiro(page, {
    aba: "faturamento", nome: "NF 9001 - Cliente Sintético A", tabela: /\/rest\/v1\/receitas/,
    abrirExclusao: () => linha("NF 9001 - Cliente Sintético A").getByTitle("Excluir").click(),
    consulta: "receitas?select=id&descricao=eq.NF%209001%20-%20Cliente%20Sint%C3%A9tico%20A",
  });
  await fechar();
});

// Produtos e Máquinas do banco de teste estão em uso (FK RESTRICT): a exclusão é RECUSADA pelo banco — é a falha real.
test("Produtos — cancelar e recusa real do banco", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/produtos");
  const antes = await rest<unknown[]>("produtos?select=id");
  const btn = page.getByRole("button", { name: /^Excluir / }).first();
  const nome = ((await btn.getAttribute("aria-label")) || "").replace(/^Excluir /, "");
  await btn.click();
  await expect(dialogo(page)).toContainText(nome);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(dialogo(page)).toHaveCount(0);
  const deletes = contar(page, "DELETE", /\/rest\/v1\/produtos/);
  await btn.click();
  await confirmar(page).dblclick();
  await expect(dialogo(page).locator(".px-alert--critical")).toContainText(/não pode ser excluído|Não foi possível/);
  await expect(dialogo(page).locator(".px-alert--critical")).toContainText("Nada foi excluído");
  expect(deletes.length, "duplo clique = 1 DELETE").toBe(1);
  expect((await rest<unknown[]>("produtos?select=id")).length, "nada excluído").toBe(antes.length);
  console.log(`produtos: recusa mostrada para "${nome}": ${await dialogo(page).locator(".px-alert--critical").innerText()}`);
  await fechar();
});

test("Máquinas — cancelar e recusa real do banco", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/maquinas");
  const antes = await rest<unknown[]>("maquinas?select=id");
  const btn = page.getByRole("button", { name: /^Excluir / }).first();
  const nome = ((await btn.getAttribute("aria-label")) || "").replace(/^Excluir /, "");
  await btn.click();
  await expect(dialogo(page)).toContainText(nome);
  await page.keyboard.press("Escape");
  await expect(dialogo(page)).toHaveCount(0);
  const deletes = contar(page, "DELETE", /\/rest\/v1\/maquinas/);
  await btn.click();
  await confirmar(page).dblclick();
  await expect(dialogo(page).locator(".px-alert--critical")).toContainText("Nada foi excluído");
  expect(deletes.length, "duplo clique = 1 DELETE").toBe(1);
  expect((await rest<unknown[]>("maquinas?select=id")).length, "nada excluído").toBe(antes.length);
  console.log(`máquinas: recusa mostrada para "${nome}": ${await dialogo(page).locator(".px-alert--critical").innerText()}`);
  await fechar();
});

test("Previsão — item previsto", async ({ browser }) => {
  const { page, fechar } = await paginaDe(browser, "admin");
  await abrir(page, "/previsao");
  const rpc = /\/rest\/v1\/rpc\/upsert_previsao_semana/;
  const btns = page.locator('button[title="Excluir"]');
  if ((await btns.count()) === 0) { console.log("previsão: semana sem itens no banco de teste — só checagem de ausência"); await fechar(); return; }
  const chamadas = contar(page, "POST", rpc);
  await btns.first().click();
  await expect(dialogo(page)).toBeVisible();
  console.log(`previsão: ${await dialogo(page).locator(".px-modal__title").innerText()}`);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.waitForTimeout(500);
  expect(chamadas.length, "cancelar não grava").toBe(0);
  await page.route(rpc, (r) => r.fulfill({ status: 500, contentType: "application/json", body: '{"message":"falha simulada"}' }));
  await btns.first().click();
  await confirmar(page).click();
  await expect(dialogo(page).locator(".px-alert--critical")).toContainText("Nada foi excluído");
  await page.unroute(rpc);
  await page.getByRole("button", { name: "Cancelar" }).click();
  const n0 = await btns.count();
  const ok = contar(page, "POST", rpc);
  await btns.first().click();
  await confirmar(page).dblclick();
  await expect(dialogo(page)).toHaveCount(0, { timeout: 30_000 });
  await page.waitForTimeout(1000);
  expect(ok.length, "duplo clique = 1 gravação").toBe(1);
  await expect(btns).toHaveCount(n0 - 1);
  await fechar();
});
