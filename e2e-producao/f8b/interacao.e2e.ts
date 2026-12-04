// Fase 8 / Frente B — Produtividade: sem estouro horizontal (1920/1366/1024/768/390), alvos ≥ 44 px no toque, foco visível
// e ordem de Tab, contraste ≥ 4,5:1 (claro e escuro), console sem erros. Mesma base do e2e-producao/interacao.e2e.ts (Fase 7).
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, clicar } from "./comum";

const ROTA = "/producao-real/indicadores";
const ABAS = ["Resumo geral", "Máquinas", "Economia"];

async function contrastes(page: Page) {
  return page.locator('[data-ui="precision"].pxan-root').evaluate((raiz) => {
    const rgb = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
    const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const fundo = (el: Element | null) => {
      const pilha: { r: number; g: number; b: number; a: number }[] = [];
      for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.a > 0) { pilha.push(c); if (c.a >= 1) break; } }
      let base = { r: 255, g: 255, b: 255 };
      for (const c of pilha.reverse()) base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) };
      return base;
    };
    // todo elemento com texto próprio visível na área da tela
    const out: { t: string; razao: number }[] = [];
    raiz.querySelectorAll("*").forEach((el) => {
      let s = ""; el.childNodes.forEach((n) => { if (n.nodeType === 3) s += n.textContent; });
      s = s.trim(); if (!s) return;
      const r = (el as HTMLElement).getBoundingClientRect(); if (!r.width || !r.height) return;
      if ((el as HTMLElement).closest("svg, [aria-hidden=\"true\"]")) return;
      const c = rgb(getComputedStyle(el).color); const f = fundo(el);
      const l1 = lum(c), l2 = lum(f);
      out.push({ t: s.slice(0, 40), razao: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100 });
    });
    return out;
  });
}

test("sem estouro horizontal da página em 1920/1366/1024/768/390 (Resumo, Máquinas, Economia)", async ({ browser }) => {
  for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024], [390, 844]]) {
    const { ctx, page } = await novaPagina(browser, "admin", { w, h });
    await abrir(page, ROTA);
    for (const aba of ABAS) {
      await clicar(page, aba);
      const r = await page.evaluate(() => ({ sw: document.scrollingElement!.scrollWidth, cw: document.scrollingElement!.clientWidth }));
      expect(r.sw, `${w}px/${aba}: largura rolável ${r.sw} > ${r.cw}`).toBeLessThanOrEqual(r.cw + 1);
    }
    await ctx.close();
  }
});

for (const [w, h] of [[768, 1024], [390, 844]]) {
  test(`toque ${w}×${h}: abas, filtros, botões e atalhos ≥ 44 px`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w, h, toque: true });
    await abrir(page, ROTA);
    const pequenos = await page.locator('[data-ui="precision"].pxan-root').evaluate((raiz) =>
      [...raiz.querySelectorAll("button, select, input")]
        .map((e) => ({ t: (e.textContent || (e as HTMLInputElement).value || "").trim().slice(0, 30), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44));
    expect(pequenos).toEqual([]);
    await ctx.close();
  });
}

for (const tema of ["light", "dark"] as const) {
  test(`contraste ≥ 4,5:1 de todo texto do Resumo (${tema})`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { tema, w: 1920, h: 1080 });
    await abrir(page, ROTA);
    const r = await contrastes(page);
    expect(r.length).toBeGreaterThan(30);
    expect(r.filter((x) => x.razao < 4.5), JSON.stringify(r.filter((x) => x.razao < 4.5))).toEqual([]);
    await ctx.close();
  });
}

test("teclado — ordem de Tab (filtros → Filtrar → Limpar → abas → atalhos), foco visível, Enter troca a aba", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin", { w: 1920, h: 1080 });
  await abrir(page, ROTA);
  await page.locator(".stx-pr-filtros-toggle").focus();
  const ordem: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const f = await page.evaluate(() => {
      const e = document.activeElement as HTMLElement;
      // fora da tela (ex.: indicador do next dev, NEXTJS-PORTAL, só em DEV) não entra na ordem
      if (!e.closest('[data-ui="precision"].pxan-root')) return null;
      const cs = getComputedStyle(e);
      return { t: (e.textContent || e.getAttribute("aria-label") || e.tagName).trim().slice(0, 30), visivel: cs.outlineStyle !== "none" && parseFloat(cs.outlineWidth) >= 2 };
    });
    if (!f) break;
    ordem.push(f.t);
    expect(f.visivel, `foco visível em ${f.t}`).toBe(true);
  }
  const idx = (t: string) => ordem.findIndex((x) => x === t);
  expect(idx("Filtrar")).toBeGreaterThan(-1);
  expect(idx("Filtrar")).toBeLessThan(idx("Resumo geral"));
  expect(idx("Economia")).toBeLessThan(idx("Detalhar por máquina"));
  const aba = page.locator(".stx-ind-tab", { hasText: "Máquinas" });
  await aba.focus(); await page.keyboard.press("Enter");
  await expect(aba).toHaveAttribute("aria-pressed", "true");
  // atalho por teclado leva à mesma aba
  await clicar(page, "Resumo geral");
  await page.getByRole("button", { name: "Ver motivos de parada" }).focus(); await page.keyboard.press("Enter");
  await expect(page.locator(".stx-ind-tab", { hasText: "Pareto de paradas" })).toHaveAttribute("aria-pressed", "true");
  console.log("ordem de Tab:", ordem.join(" › "));
  await ctx.close();
});

test("console sem erros (admin e historico, todas as abas, claro e escuro)", async ({ browser }) => {
  const erros: string[] = [];
  for (const [perfil, tema] of [["admin", "light"], ["historico", "dark"]] as const) {
    const { ctx, page } = await novaPagina(browser, perfil, { tema });
    page.on("console", (m) => { if (m.type() === "error") erros.push(`${perfil}: ${m.text().slice(0, 200)}`); });
    page.on("pageerror", (e) => erros.push(`${perfil}: ${e.message.slice(0, 200)}`));
    await abrir(page, ROTA);
    for (const aba of ["Resumo geral", "Evolução diária", "Máquinas", "Produtos", "Operações", "Funcionários", "Pareto de paradas", "Economia"]) await clicar(page, aba);
    await ctx.close();
  }
  console.log("erros de console:", JSON.stringify(erros));
  expect(erros).toEqual([]);
});
