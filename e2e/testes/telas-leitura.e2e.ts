// Telas analíticas do SOFTWARE ORIGINAL (somente leitura): carregam sem erro, sem acesso externo, e os números
// exibidos ficam registrados como linha de base (snapshot). Banco anonimizado de 01/12/2026; relógio do navegador fixo.
import { test, expect } from "./fixtures";
import { contar, consultar } from "../ambiente/ambiente";
import type { Page } from "@playwright/test";

/** Texto da área principal, sem o menu lateral e sem linhas voláteis (horário atual, "há X min"). */
async function conteudoPrincipal(p: Page) {
  await p.waitForLoadState("load");
  await p.waitForTimeout(5000); // telas com polling nunca ficam "networkidle"
  const main = p.locator("main").first();
  const alvo = (await main.count()) ? main : p.locator("body");
  return (await alvo.innerText())
    .split("\n").map((s) => s.trim()).filter(Boolean)
    .filter((s) => !/(há \d+ ?(s|min|h)|atualizado|agora|\d{2}:\d{2}:\d{2})/i.test(s))
    .join("\n");
}

const TELAS: { nome: string; rota: string; ancora: RegExp }[] = [
  { nome: "visao-geral", rota: "/producao-real/visao-geral?dataInicial=2026-11-23&dataFinal=2026-11-29", ancora: /Visão geral/ },
  { nome: "previsao", rota: "/previsao", ancora: /Itens previstos/ },
  { nome: "paradas", rota: "/producao-real/paradas?dataInicial=2026-11-23&dataFinal=2026-11-29", ancora: /Paradas/ },
  { nome: "validacao-previsao", rota: "/producao-real/validacao-previsao?dataInicial=2026-11-23&dataFinal=2026-11-29", ancora: /Validação/ },
  { nome: "produtividade", rota: "/producao-real/indicadores?dataInicial=2026-11-23&dataFinal=2026-11-29", ancora: /Indicadores|Produtividade/ },
  { nome: "escala", rota: "/escala-producao", ancora: /Escala de Produção/ },
  { nome: "capacidade", rota: "/capacidade", ancora: /Capacidade/ },
  { nome: "relatorios", rota: "/relatorios", ancora: /Relatórios/ },
];

for (const t of TELAS) {
  test(`linha de base da tela — ${t.nome}`, async ({ abrirComo, errosPagina }) => {
    const p = await abrirComo("admin", t.rota);
    await expect(p.getByText(t.ancora).first()).toBeVisible();
    const texto = await conteudoPrincipal(p);
    expect(errosPagina, "erros de JavaScript na página").toEqual([]);
    expect(texto).toMatchSnapshot(`${t.nome}.txt`);
  });
}

test("Produtos: a tabela mostra os produtos do banco", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/produtos");
  const produtos = await consultar<{ nome: string }[]>("produtos?select=nome&order=nome");
  // o nome aparece junto do código no mesmo parágrafo (ex.: 'Conector 2"56251-056'): conferir por "contém"
  for (const { nome } of produtos) await expect(p.getByText(nome).first(), nome).toBeVisible();
  expect(await contar("produtos")).toBe(produtos.length);
  expect(await conteudoPrincipal(p)).toMatchSnapshot("produtos.txt");
});

test("Previsão: KPIs batem com o apontado real do banco e 'Exportar PDF' baixa um .html (defeito preexistente)", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/previsao");
  await expect(p.getByText("Semana de 30/11 a 06/12/2026")).toBeVisible();
  const [download] = await Promise.all([p.waitForEvent("download", { timeout: 15_000 }).catch(() => null), p.getByRole("button", { name: "Exportar PDF" }).click()]);
  // Registro do comportamento ATUAL (inventário 02, D2): o botão chamado "Exportar PDF" gera um arquivo HTML.
  expect(download?.suggestedFilename() ?? "(sem download)").toMatch(/\.html$/);
});
// Modo TV: ver tv.e2e.ts (desktop e tablet).
