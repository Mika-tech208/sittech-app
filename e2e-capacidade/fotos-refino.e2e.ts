// Fase 5b (refino da Capacidade): capturas reais, MESMA lista antes (integração 988cc99) e depois (refino), com os mesmos dados,
// perfil e semana. E2E_PREFIXO=antes|depois. Imagens em E2E_PASTA_IMAGENS (C:\dev\Sittech-Fase5b\capacidade).
import fs from "node:fs";
import path from "node:path";
import { test, capturar, novaPagina, abrirCapacidade, avancarSemanas, PASTA_IMAGENS, type Captura } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
const PRE = process.env.E2E_PREFIXO || "depois";
const S21 = 3, S14 = 2, S07 = 1, S28 = 4;
const tema = (t: "light" | "dark") => (t === "light" ? "claro" : "escuro");

/** Recorte de um elemento sobre a página inteira. */
async function recorte(page: Page, sel: string, arquivo: string) {
  await page.evaluate(() => window.scrollTo(0, 0));
  const caixa = await page.locator(sel).first().evaluate((el) => { const r = el.getBoundingClientRect(); return { x: r.x + window.scrollX, y: r.y + window.scrollY, width: r.width, height: r.height }; });
  await page.screenshot({ path: path.join(PASTA_IMAGENS, arquivo), fullPage: true, clip: caixa });
}

test("telas (resoluções × tema)", async ({ browser }) => {
  test.setTimeout(900_000);
  const lista: Captura[] = [];
  for (const t of ["light", "dark"] as const) {
    lista.push(
      { nome: `${PRE}-01-1920-${tema(t)}-21-12`, perfil: "admin", w: 1920, h: 1080, tema: t, semana: S21 },
      { nome: `${PRE}-02-1366-${tema(t)}-21-12`, perfil: "admin", w: 1366, h: 768, tema: t, semana: S21 },
      { nome: `${PRE}-03-tablet-768x1024-${tema(t)}-21-12`, perfil: "admin", w: 768, h: 1024, tema: t, semana: S21, inteira: true },
      { nome: `${PRE}-04-390-${tema(t)}-21-12`, perfil: "admin", w: 390, h: 844, tema: t, semana: S21, inteira: true },
      { nome: `${PRE}-05-pagina-inteira-1920-${tema(t)}-21-12`, perfil: "admin", w: 1920, h: 1080, tema: t, semana: S21, inteira: true },
    );
  }
  lista.push(
    { nome: `${PRE}-06-pagina-inteira-1366-claro-14-12-suficiente`, perfil: "admin", w: 1366, h: 768, tema: "light", semana: S14, inteira: true },
    { nome: `${PRE}-07-perfil-so-capacidade-1366-claro-21-12`, perfil: "capacidade", w: 1366, h: 768, tema: "light", semana: S21, inteira: true },
    { nome: `${PRE}-08-perfil-sem-financeiro-com-preco-1366-claro-21-12`, perfil: "capprev", w: 1366, h: 768, tema: "light", semana: S21, inteira: true },
    { nome: `${PRE}-09-semana-vazia-1366-claro-07-12`, perfil: "admin", w: 1366, h: 768, tema: "light", semana: S07 },
    { nome: `${PRE}-10-indisponivel-rotas-1366-claro-30-11`, perfil: "admin", w: 1366, h: 768, tema: "light", inteira: true },
  );
  for (const c of lista) await capturar(browser, c);
});

test("sobrecarga 167% (21/12) e 187% + 115% (28/12, cenário só de captura) — recortes da régua", async ({ browser }) => {
  test.setTimeout(600_000);
  for (const t of ["light", "dark"] as const) {
    for (const [semana, rot] of [[S21, "167"], [S28, "187-e-115"]] as const) {
      for (const w of [1920, 390]) {
        const { ctx, page } = await novaPagina(browser, "admin", { w, h: w > 1000 ? 1080 : 844, tema: t });
        await abrirCapacidade(page);
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
        await avancarSemanas(page, semana);
        await page.waitForTimeout(800);
        await recorte(page, "section[aria-labelledby=pxcap-op-t]", `${PRE}-11-sobrecarga-${rot}-${w}-${tema(t)}.png`);
        if (w === 1920 && t === "light") await recorte(page, ".pxcap-topo", `${PRE}-12-topo-${rot === "167" ? "21-12" : "28-12"}-1920-claro.png`);
        await ctx.close();
      }
    }
  }
});

test("configuração da semana e cadastro permanente (recortes)", async ({ browser }) => {
  for (const t of ["light", "dark"] as const) {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1920, h: 1080, tema: t });
    await abrirCapacidade(page);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await avancarSemanas(page, S21);
    await page.waitForTimeout(800);
    await recorte(page, ".pxcap-temp", `${PRE}-13-maquinas-da-semana-${tema(t)}.png`);
    await recorte(page, ".pxcap-perm", `${PRE}-14-cadastro-permanente-${tema(t)}.png`);
    await recorte(page, "section[aria-labelledby=pxcap-aloc-t]", `${PRE}-15-alocacao-por-produto-${tema(t)}.png`);
    await ctx.close();
  }
});

test("estados: erro, carregando, acesso negado; foco de teclado", async ({ browser }) => {
  {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema: "light" });
    await page.route(/\/rest\/v1\/fixed_costs/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "falha simulada" }) }));
    await abrirCapacidade(page);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await avancarSemanas(page, S21);
    await page.getByTestId("cap-erro").first().waitFor();
    await page.screenshot({ path: path.join(PASTA_IMAGENS, `${PRE}-16-erro-1366-claro.png`) });
    await ctx.close();
  }
  {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema: "light" });
    await page.route(/\/rest\/v1\/previsoes/, async (r) => { await new Promise((ok) => setTimeout(ok, 15_000)); await r.continue().catch(() => undefined); });
    await page.goto("/capacidade");
    await page.waitForTimeout(4000);
    await page.screenshot({ path: path.join(PASTA_IMAGENS, `${PRE}-17-carregando-1366-claro.png`) });
    await ctx.close();
  }
  {
    const { ctx, page } = await novaPagina(browser, "usuario1", { w: 1366, h: 768, tema: "light" });
    await page.goto("/capacidade");
    await page.getByText("Você não tem permissão para acessar esta área.").waitFor({ timeout: 90_000 });
    await page.screenshot({ path: path.join(PASTA_IMAGENS, `${PRE}-18-acesso-negado-1366.png`) });
    await ctx.close();
  }
  {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema: "light" });
    await abrirCapacidade(page);
    await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await avancarSemanas(page, S21);
    await page.getByRole("switch", { name: "Etiquetadora 15: disponível nesta semana" }).focus();
    await page.keyboard.press("Tab");
    await page.keyboard.press("Shift+Tab");
    await recorte(page, ".pxcap-temp", `${PRE}-19-foco-teclado-interruptor-claro.png`);
    await ctx.close();
  }
});

test("antes × depois lado a lado (só quando as duas imagens existem)", async ({ browser }) => {
  test.skip(PRE !== "depois", "só no DEPOIS");
  const pares = fs.readdirSync(PASTA_IMAGENS).filter((f) => f.startsWith("antes-") && fs.existsSync(path.join(PASTA_IMAGENS, f.replace(/^antes-/, "depois-"))));
  const ctx = await browser.newContext({ viewport: { width: 2000, height: 1000 } });
  const page = await ctx.newPage();
  for (const a of pares) {
    const d = a.replace(/^antes-/, "depois-");
    const img = (n: string) => `data:image/png;base64,${fs.readFileSync(path.join(PASTA_IMAGENS, n)).toString("base64")}`;
    await page.setContent(`<html><body style="margin:0;background:#1d1d1b;font:600 22px Arial;color:#fff;display:flex;gap:16px;padding:16px;align-items:flex-start">
      <figure style="margin:0;flex:1"><figcaption style="padding:0 0 10px">ANTES (integração 988cc99)</figcaption><img style="width:100%;display:block" src="${img(a)}"></figure>
      <figure style="margin:0;flex:1"><figcaption style="padding:0 0 10px">DEPOIS (refino)</figcaption><img style="width:100%;display:block" src="${img(d)}"></figure></body></html>`);
    await page.waitForTimeout(200);
    fs.mkdirSync(path.join(PASTA_IMAGENS, "lado-a-lado"), { recursive: true });
    await page.screenshot({ path: path.join(PASTA_IMAGENS, "lado-a-lado", a.replace(/^antes-/, "")), fullPage: true });
  }
  await ctx.close();
});

test("200%+ (fixture do componente real: o motor não chega a 200% com dados reais)", async ({ browser }) => {
  const arq = process.env.E2E_FIXTURE_HTML;
  test.skip(!arq || !fs.existsSync(arq) || PRE !== "depois", "precisa do HTML gerado por reguaSobrecarga.test.tsx");
  const raiz = path.join(__dirname, "..");
  const css = ["src/components/precision/tokens.css", "src/components/precision/precision.css", "src/features/capacidade/capacidade.css"]
    .map((f) => fs.readFileSync(path.join(raiz, f), "utf8")).join("\n");
  const fonte = fs.readFileSync(path.join(raiz, "src/app/fonts/archivo/Archivo-wdth-wght.ttf")).toString("base64");
  for (const t of ["light", "dark"] as const) {
    for (const w of [1280, 390]) {
      const ctx = await browser.newContext({ viewport: { width: w, height: 900 } });
      const page = await ctx.newPage();
      await page.setContent(`<!doctype html><html><head><style>
        @font-face { font-family: "ArchivoFx"; src: url(data:font/ttf;base64,${fonte}); font-stretch: 62% 125%; font-weight: 100 900; }
        ${css}
        body { margin: 0; background: ${t === "light" ? "#EFEFEC" : "#101010"}; }
        [data-ui="precision"] { --font-archivo: "ArchivoFx"; padding: 16px; }
      </style></head><body><div data-ui="precision" data-theme="${t}" data-density="comfortable" class="px-root">
        <p style="font:600 12px Arial;color:${t === "light" ? "#45453F" : "#C2C2BC"};margin:0 0 8px">Fixture do componente CapacidadePorOperacao (código real do refino, dados fictícios de 40% a 400%)</p>
        ${fs.readFileSync(arq!, "utf8")}</div></body></html>`);
      await page.waitForTimeout(400);
      await page.screenshot({ path: path.join(PASTA_IMAGENS, `${PRE}-20-fixture-200-250-400-${w}-${tema(t)}.png`), fullPage: true });
      await ctx.close();
    }
  }
});
