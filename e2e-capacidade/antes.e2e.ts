// Captura do ANTES (código de feat/precision-ui-produtos, SEM nenhuma mudança da Fase 5): estado normalizado por semana/perfil/modo
// e imagens. Rodado UMA vez antes de codar; os JSON ficam em e2e-capacidade/referencia e são a régua do "depois".
import fs from "node:fs";
import path from "node:path";
import { test, expect, extrairAntes, abrirCapacidade, estadoDasSemanas, novaPagina, PASTA_REF, capturar } from "./comum";

test.describe.configure({ mode: "serial" });

test("antes — admin, 4 semanas (normal e modo privado)", async ({ browser }) => {
  fs.mkdirSync(PASTA_REF, { recursive: true });
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirCapacidade(page);
  const normal = await estadoDasSemanas(page, extrairAntes);
  expect(normal["21-12"].alocacao.length).toBe(5);
  fs.writeFileSync(path.join(PASTA_REF, "estado-admin.json"), JSON.stringify(normal, null, 2));
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  await page.waitForTimeout(300);
  fs.writeFileSync(path.join(PASTA_REF, "estado-admin-privado-21-12.json"), JSON.stringify(await extrairAntes(page), null, 2));
  await ctx.close();
});

test("antes — perfil só Capacidade e perfil sem Capacidade", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "capacidade");
  await abrirCapacidade(page);
  fs.writeFileSync(path.join(PASTA_REF, "estado-capacidade.json"), JSON.stringify(await estadoDasSemanas(page, extrairAntes), null, 2));
  await ctx.close();
  const { ctx: ctx2, page: p2 } = await novaPagina(browser, "usuario1");
  await p2.goto("/capacidade");
  await p2.waitForTimeout(8000);
  const texto = (await p2.locator(".stx-content-wrapper, main, body").first().innerText()).trim();
  fs.writeFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), texto);
  await ctx2.close();
});

test("antes — imagens", async ({ browser }) => {
  test.setTimeout(600_000);
  for (const c of [
    { nome: "antes-01-1920-claro-semana-30-11", w: 1920, h: 1080, tema: "light" as const },
    { nome: "antes-02-1920-claro-semana-21-12-sobrecarga", w: 1920, h: 1080, tema: "light" as const, semana: 3 },
    { nome: "antes-03-1920-escuro-semana-21-12", w: 1920, h: 1080, tema: "dark" as const, semana: 3 },
    { nome: "antes-04-1366-claro-semana-21-12", w: 1366, h: 768, tema: "light" as const, semana: 3 },
    { nome: "antes-05-pagina-inteira-1920-claro-semana-21-12", w: 1920, h: 1080, tema: "light" as const, semana: 3, inteira: true },
    { nome: "antes-06-pagina-inteira-1920-claro-semana-14-12", w: 1920, h: 1080, tema: "light" as const, semana: 2, inteira: true },
    { nome: "antes-07-semana-vazia-1920-claro", w: 1920, h: 1080, tema: "light" as const, semana: 1 },
    { nome: "antes-08-tablet-768-semana-21-12", w: 768, h: 1024, tema: "light" as const, semana: 3, inteira: true },
    { nome: "antes-09-smartphone-390-semana-21-12", w: 390, h: 844, tema: "light" as const, semana: 3, inteira: true },
    { nome: "antes-10-pagina-inteira-1920-claro-semana-30-11-rotas", w: 1920, h: 1080, tema: "light" as const, inteira: true },
  ]) await capturar(browser, { perfil: "admin", ...c });
});
