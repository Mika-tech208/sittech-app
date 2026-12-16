// B26 (reteste pós-R2, 16/12): perfil só Histórico não recebe "Custo ocioso" em Paradas; admin continua recebendo.
// Banco local sittech_f10_mat_a + R2 + B3 (= PROD de 16/12). Só leitura.
import { test, expect, type Page } from "@playwright/test";
import { novaPagina, abrir, texto } from "./comum";

async function aba(p: Page, nome: string | RegExp) { await p.getByRole("tab", { name: nome }).or(p.getByRole("button", { name: nome }).and(p.locator(":not([data-nav-item])"))).first().click(); await p.waitForTimeout(800); }

async function lerParadas(browser: import("@playwright/test").Browser, perfil: string) {
  const { ctx, page } = await novaPagina(browser, perfil);
  const custos: (number | null)[] = [];
  page.on("response", async (r) => {
    if (!/\/rpc\/obter_paradas_producao/.test(r.url())) return;
    try { const j = await r.json(); if (Array.isArray(j)) for (const l of j) custos.push(l.custo_hora_operacao_vigente ?? null); } catch { /* */ }
  });
  await abrir(page, "/producao-real/paradas");
  const resumo0 = (await texto(page)).replace(/\s+/g, " ");
  await aba(page, "Detalhado");
  const hs = await page.locator("table thead th").allInnerTexts();
  const i = hs.findIndex((h) => /Custo ocioso/i.test(h));
  const celulas = i >= 0 ? await page.locator(`table tbody tr td:nth-child(${i + 1})`).allInnerTexts() : [];
  const resumo = resumo0;
  await ctx.close();
  return { custos, celulas, temColuna: i >= 0, resumo };
}

test("B26 pós-R2: custo ocioso só para quem tem Financeiro/Custo por hora", async ({ browser }) => {
  const adm = await lerParadas(browser, "admin");
  const hist = await lerParadas(browser, "hist");
  const oc = (t: string) => (t.match(/CUSTO DO TEMPO OCIOSO\s+(\S+(?: \S+)?)/) || [])[1] || "?";
  for (const [n, r] of [["admin", adm.resumo], ["hist", hist.resumo]] as const) for (const m of r.matchAll(/(CUSTO DO TEMPO OCIOSO|Custo ocioso)[^]{0,60}/gi)) console.log("B26|trecho|" + n + "|" + m[0]);
  console.log("B26|resumo|admin=" + oc(adm.resumo) + "|hist=" + oc(hist.resumo));
  console.log("B26|admin|rede custo não nulo=" + adm.custos.filter((x) => x !== null).length + "/" + adm.custos.length + "|células com R$=" + adm.celulas.filter((c) => /R\$/.test(c)).length + "/" + adm.celulas.length);
  console.log("B26|hist|rede custo não nulo=" + hist.custos.filter((x) => x !== null).length + "/" + hist.custos.length + "|células com R$=" + hist.celulas.filter((c) => /R\$/.test(c)).length + "/" + hist.celulas.length + "|amostra=" + JSON.stringify(hist.celulas.slice(0, 3)));
  expect(adm.custos.length).toBeGreaterThan(0);
  expect(adm.custos.some((x) => x !== null)).toBe(true);
  expect(/R\$/.test(oc(adm.resumo))).toBe(true);
  expect(hist.custos.length).toBeGreaterThan(0);
  expect(hist.custos.every((x) => x === null)).toBe(true);
  expect(hist.celulas.some((c) => /R\$/.test(c))).toBe(false);
  expect(/R\$/.test(oc(hist.resumo))).toBe(false);
});
