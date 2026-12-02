// Modo TV (metas) do software original — desktop e tablet. Só leitura; sem login de tela cheia nem rede externa.
import { test, expect } from "./fixtures";

test("Modo TV: cards de meta por produto, sem erro e sem valores em R$", async ({ abrirComo, errosPagina }, info) => {
  const p = await abrirComo("admin", "/escala-producao/tv");
  await expect(p.getByText("Meta").first()).toBeVisible();
  await p.waitForTimeout(3000);
  const texto = await p.locator("body").innerText();
  expect(errosPagina).toEqual([]);
  expect(texto, "TV passiva: sem valores financeiros").not.toMatch(/R\$/);
  // produtos e percentuais exibidos (linha de base; nomes de produto não são dados pessoais)
  const linhas = texto.split("\n").map((s) => s.trim()).filter((s) => /%$|^Meta|^Produzido|^Faltam/.test(s) || /^[A-ZÁ-Ú][\w .\/"()-]+$/.test(s));
  expect(linhas.join("\n")).toMatchSnapshot(`tv-${info.project.name}.txt`);
});
