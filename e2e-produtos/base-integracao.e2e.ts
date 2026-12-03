// Régua do refino (Fase 5b): grava, sobre o código da INTEGRAÇÃO (988cc99, antes de qualquer mudança do refino),
// a lista normalizada por perfil/modo com o MESMO extrator do depois (extrairDepois). Rodar UMA vez antes de codar,
// com E2E_PASTA_REF apontando para uma pasta fora do Git. O produtos.e2e.ts compara o depois com estes arquivos.
import fs from "node:fs";
import path from "node:path";
import { test, expect, extrairDepois, abrirProdutos, estadoDe, PASTA_REF } from "./comum";

test.describe.configure({ mode: "serial" });

const contexto = (b: import("@playwright/test").Browser, perfil: "admin" | "produtos" | "usuario1") =>
  b.newContext({ storageState: estadoDe(perfil), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });

test("base — lista do admin (normal e modo privado)", async ({ browser }) => {
  fs.mkdirSync(PASTA_REF, { recursive: true });
  const ctx = await contexto(browser, "admin");
  const page = await ctx.newPage();
  await abrirProdutos(page);
  const cabecalho = (await page.locator(".stx-prod-count").textContent())?.trim();
  const nota = (await page.getByText("Valor recebido é cadastrado;").textContent())?.trim();
  const lista = await extrairDepois(page);
  expect(lista.length).toBeGreaterThan(20);
  fs.writeFileSync(path.join(PASTA_REF, "lista-admin.json"), JSON.stringify({ cabecalho, nota, lista }, null, 2));
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  fs.writeFileSync(path.join(PASTA_REF, "lista-admin-privado.json"), JSON.stringify(await extrairDepois(page), null, 2));
  await ctx.close();
});

test("base — perfil só Produtos e perfil sem Produtos", async ({ browser }) => {
  const ctx = await contexto(browser, "produtos");
  const page = await ctx.newPage();
  await abrirProdutos(page);
  fs.writeFileSync(path.join(PASTA_REF, "lista-produtos.json"), JSON.stringify(await extrairDepois(page), null, 2));
  await ctx.close();
  const ctx2 = await contexto(browser, "usuario1");
  const p2 = await ctx2.newPage();
  await p2.goto("/produtos");
  await expect(p2.getByText("Você não tem permissão para acessar esta área.")).toBeVisible({ timeout: 60_000 });
  fs.writeFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), (await p2.locator("body").innerText()).trim());
  await ctx2.close();
});
