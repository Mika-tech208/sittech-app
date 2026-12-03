// Capturas reais da Capacidade semanal no Precision UI (Fase 5), gravadas em C:\dev\Sittech-Fase5\capacidade.
import fs from "node:fs";
import path from "node:path";
import { test, capturar, novaPagina, abrirCapacidade, avancarSemanas, PASTA_IMAGENS, type Captura } from "./comum";

test.describe.configure({ mode: "serial" });

const S21 = 3, S14 = 2, S07 = 1;
const sobrecarga = async (p: import("@playwright/test").Page) => { await p.getByRole("heading", { name: "Capacidade por operação" }).scrollIntoViewIfNeeded(); };

test("capturas — telas", async ({ browser }) => {
  test.setTimeout(900_000);
  const lista: Captura[] = [
    { nome: "01-1920-claro-semana-21-12", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: S21 },
    { nome: "02-1920-escuro-semana-21-12", perfil: "admin", w: 1920, h: 1080, tema: "dark", semana: S21 },
    { nome: "03-1366-claro-semana-21-12", perfil: "admin", w: 1366, h: 768, tema: "light", semana: S21 },
    { nome: "04-1366-escuro-semana-21-12", perfil: "admin", w: 1366, h: 768, tema: "dark", semana: S21 },
    { nome: "05-pagina-inteira-1920-claro-semana-21-12", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: S21, inteira: true },
    { nome: "06-pagina-inteira-1920-escuro-semana-14-12-suficiente", perfil: "admin", w: 1920, h: 1080, tema: "dark", semana: S14, inteira: true },
    { nome: "07-tablet-768-claro-semana-21-12", perfil: "admin", w: 768, h: 1024, tema: "light", semana: S21, inteira: true },
    { nome: "08-smartphone-390-claro-semana-21-12", perfil: "admin", w: 390, h: 844, tema: "light", semana: S21, inteira: true },
    { nome: "09-smartphone-390-escuro-semana-21-12", perfil: "admin", w: 390, h: 844, tema: "dark", semana: S21, inteira: true },
    { nome: "10-sobrecarga-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: S21, antes: sobrecarga },
    { nome: "11-rotas-alternativas-1920-claro-semana-30-11", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true },
    { nome: "12-semana-vazia-1920-claro-07-12", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: S07 },
    { nome: "15-perfil-sem-financeiro-1920-claro-semana-21-12", perfil: "capacidade", w: 1920, h: 1080, tema: "light", semana: S21 },
    { nome: "16-modo-privado-1920-claro-semana-21-12", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: S21, antes: async (p) => { await p.getByRole("button", { name: "Ocultar valores" }).click(); await p.waitForTimeout(300); } },
  ];
  for (const c of lista) await capturar(browser, c);
});

/** Recorte de um elemento sobre a página inteira (com a página no topo, a barra superior fixa não cobre o recorte). */
async function recorte(page: import("@playwright/test").Page, sel: string, arquivo: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const caixa = await page.locator(sel).evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }; });
  await page.screenshot({ path: path.join(PASTA_IMAGENS, arquivo), fullPage: true, clip: caixa });
}

test("capturas — configurações (máquinas da semana e cadastro permanente)", async ({ browser }) => {
  for (const tema of ["light", "dark"] as const) {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1920, h: 1080, tema });
    await abrirCapacidade(page);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await avancarSemanas(page, S21);
    await page.waitForTimeout(800);
    await recorte(page, ".pxcap-temp", `13-configuracao-da-semana-${tema === "light" ? "claro" : "escuro"}.png`);
    await page.getByLabel("Padrão de dias úteis por semana (semanas novas)").focus();
    await recorte(page, ".pxcap-perm", `14-cadastro-permanente-${tema === "light" ? "claro" : "escuro"}.png`);
    await recorte(page, "section[aria-labelledby=pxcap-op-t]", `10b-capacidade-por-operacao-sobrecarga-${tema === "light" ? "claro" : "escuro"}.png`);
    await ctx.close();
  }
});

test("capturas — estados de erro, carregamento e acesso", async ({ browser }) => {
  // erro: a leitura dos custos falha (só nesta página de teste) → a tela mostra a mensagem do hook, sem quebrar
  {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema: "light" });
    await page.route(/\/rest\/v1\/fixed_costs/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "falha simulada" }) }));
    await abrirCapacidade(page);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await avancarSemanas(page, S21);
    await page.getByTestId("cap-erro").first().waitFor();
    await page.screenshot({ path: path.join(PASTA_IMAGENS, "17-erro-custos-1366-claro.png") });
    await ctx.close();
  }
  // carregando: a leitura das previsões demora → tela de carregamento do app (não alterada)
  {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema: "light" });
    await page.route(/\/rest\/v1\/previsoes/, async (r) => { await new Promise((ok) => setTimeout(ok, 15_000)); await r.continue().catch(() => undefined); });
    await page.goto("/capacidade");
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(PASTA_IMAGENS, "18-carregando-1366-claro.png") });
    await ctx.close();
  }
  // perfil sem a permissão "capacidade"
  {
    const { ctx, page } = await novaPagina(browser, "usuario1", { w: 1366, h: 768, tema: "light" });
    await page.goto("/capacidade");
    await page.getByText("Você não tem permissão para acessar esta área.").waitFor({ timeout: 90_000 });
    await page.screenshot({ path: path.join(PASTA_IMAGENS, "19-acesso-negado-usuario-sem-capacidade.png") });
    await ctx.close();
  }
});

test("capturas — antes × depois lado a lado", async ({ browser }) => {
  const pares = [
    ["antes-02-1920-claro-semana-21-12-sobrecarga", "01-1920-claro-semana-21-12", "30-antes-depois-1920-claro-21-12"],
    ["antes-03-1920-escuro-semana-21-12", "02-1920-escuro-semana-21-12", "31-antes-depois-1920-escuro-21-12"],
    ["antes-04-1366-claro-semana-21-12", "03-1366-claro-semana-21-12", "32-antes-depois-1366-claro-21-12"],
    ["antes-05-pagina-inteira-1920-claro-semana-21-12", "05-pagina-inteira-1920-claro-semana-21-12", "33-antes-depois-pagina-inteira-21-12"],
    ["antes-10-pagina-inteira-1920-claro-semana-30-11-rotas", "11-rotas-alternativas-1920-claro-semana-30-11", "34-antes-depois-rotas-alternativas-30-11"],
    ["antes-09-smartphone-390-semana-21-12", "08-smartphone-390-claro-semana-21-12", "35-antes-depois-smartphone-390"],
  ];
  const ctx = await browser.newContext({ viewport: { width: 2000, height: 1000 } });
  const page = await ctx.newPage();
  for (const [a, d, saida] of pares) {
    const img = (n: string) => `data:image/png;base64,${fs.readFileSync(path.join(PASTA_IMAGENS, `${n}.png`)).toString("base64")}`;
    await page.setContent(`<html><body style="margin:0;background:#1d1d1b;font:600 22px Arial;color:#fff;display:flex;gap:16px;padding:16px;align-items:flex-start">
      <figure style="margin:0;flex:1"><figcaption style="padding:0 0 10px">ANTES</figcaption><img style="width:100%;display:block" src="${img(a)}"></figure>
      <figure style="margin:0;flex:1"><figcaption style="padding:0 0 10px">DEPOIS</figcaption><img style="width:100%;display:block" src="${img(d)}"></figure></body></html>`);
    await page.waitForTimeout(300);
    await page.screenshot({ path: path.join(PASTA_IMAGENS, `${saida}.png`), fullPage: true });
  }
  await ctx.close();
});
