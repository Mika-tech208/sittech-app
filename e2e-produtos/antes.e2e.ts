// Captura do ANTES (código de produção, sem nenhuma mudança da Fase 4): lista normalizada por perfil/modo e imagens.
// Rodado UMA vez antes de codar; os JSON ficam em e2e-produtos/referencia e são a régua do "depois".
import fs from "node:fs";
import path from "node:path";
import { test, expect, extrairAntes, abrirProdutos, estadoDe, PASTA_REF, capturar } from "./comum";

test.describe.configure({ mode: "serial" });

test("antes — lista do admin (normal e modo privado)", async ({ browser }) => {
  fs.mkdirSync(PASTA_REF, { recursive: true });
  const ctx = await browser.newContext({ storageState: estadoDe("admin"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const page = await ctx.newPage();
  await abrirProdutos(page);
  const cab = (await page.locator(".stx-prod-count").textContent())?.trim();
  const lista = await extrairAntes(page);
  expect(lista.length).toBeGreaterThan(20);
  const nota = (await page.getByText("Valor recebido é cadastrado;").textContent())?.trim();
  fs.writeFileSync(path.join(PASTA_REF, "lista-admin.json"), JSON.stringify({ cabecalho: cab, nota, lista }, null, 2));
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  const privado = await extrairAntes(page);
  fs.writeFileSync(path.join(PASTA_REF, "lista-admin-privado.json"), JSON.stringify(privado, null, 2));
  await ctx.close();
});

test("antes — perfil só Produtos e perfil sem Produtos", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: estadoDe("produtos"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const page = await ctx.newPage();
  await abrirProdutos(page);
  fs.writeFileSync(path.join(PASTA_REF, "lista-produtos.json"), JSON.stringify(await extrairAntes(page), null, 2));
  await ctx.close();
  const ctx2 = await browser.newContext({ storageState: estadoDe("usuario1"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p2 = await ctx2.newPage();
  await p2.goto("/produtos");
  await p2.waitForTimeout(8000);
  const texto = (await p2.locator(".stx-content-wrapper, main, body").first().innerText()).trim();
  fs.writeFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), texto);
  await ctx2.close();
});

test("antes — imagens", async ({ browser }) => {
  test.setTimeout(600_000);
  const editarMuitas = async (p: import("@playwright/test").Page) => {
    const linha = p.locator(".stx-prod-table-row", { hasText: "Sintético — Muitas etapas e máquinas" });
    await linha.getByTitle("Editar").click();
    await p.waitForTimeout(400);
  };
  for (const c of [
    { nome: "antes-01-produtos-1920-claro", w: 1920, h: 1080, tema: "light" as const },
    { nome: "antes-02-produtos-1920-escuro", w: 1920, h: 1080, tema: "dark" as const },
    { nome: "antes-03-produtos-1366-claro", w: 1366, h: 768, tema: "light" as const },
    { nome: "antes-04-produtos-pagina-inteira-1920-claro", w: 1920, h: 1080, tema: "light" as const, inteira: true },
    { nome: "antes-05-produtos-tablet-768", w: 768, h: 1024, tema: "light" as const },
    { nome: "antes-06-produtos-smartphone-390", w: 390, h: 844, tema: "light" as const },
    { nome: "antes-07-formulario-cadastro-1920-claro", w: 1920, h: 1080, tema: "light" as const, antes: async (p: import("@playwright/test").Page) => { await p.getByRole("button", { name: "+ Novo produto" }).click(); } },
    { nome: "antes-08-formulario-edicao-pagina-inteira-1920-claro", w: 1920, h: 1080, tema: "light" as const, inteira: true, antes: editarMuitas },
  ]) await capturar(browser, { perfil: "admin", ...c });
});
