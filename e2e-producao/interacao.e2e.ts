// Só da tela NOVA: sem estouro horizontal (1920/1366/1024/768/390), alvos ≥ 44 px no toque, foco visível por teclado
// e contraste ≥ 4,5:1 dos textos principais, nos temas claro e escuro.
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, clicar } from "./comum";

const TELAS = [
  { id: "produtividade", rota: "/producao-real/indicadores", aba: "Economia" },
  { id: "desvios", rota: "/producao-real/desvios", aba: "" },
  { id: "paradas", rota: "/producao-real/paradas", aba: "Detalhado" },
  { id: "validacao", rota: "/producao-real/validacao-previsao", aba: "Produtos programados" },
  { id: "funcionarios", rota: "/producao-real/funcionarios", aba: "Lista de funcionários" },
];

async function semEstouro(page: Page) {
  return page.evaluate(() => {
    const el = document.scrollingElement!;
    return { sw: el.scrollWidth, cw: el.clientWidth };
  });
}

/** Contraste do texto contra o 1º fundo opaco dos ancestrais (fundos rgba compostos sobre o de baixo). */
async function contrastes(page: Page) {
  return page.locator('[data-ui="precision"].pxan-root').evaluate((raiz) => {
    const rgb = (s: string) => { const m = s.match(/[\d.]+/g)!.map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
    const lum = (c: { r: number; g: number; b: number }) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(c.r) + 0.7152 * f(c.g) + 0.0722 * f(c.b); };
    const fundo = (el: Element | null): { r: number; g: number; b: number } => {
      const pilha: { r: number; g: number; b: number; a: number }[] = [];
      for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c.a > 0) { pilha.push(c); if (c.a >= 1) break; } }
      let base = { r: 255, g: 255, b: 255 };
      for (const c of pilha.reverse()) base = { r: c.r * c.a + base.r * (1 - c.a), g: c.g * c.a + base.g * (1 - c.a), b: c.b * c.a + base.b * (1 - c.a) };
      return base;
    };
    const sels = [".px-ph__title", ".stx-panel-title", ".stx-panel-sub", ".stx-label", ".stx-ind-tab", ".stx-ind-tab.active", ".stx-capacidade-reais-label", ".stx-capacidade-reais-valor",
      ".stx-ind-tabela-header span", ".stx-ind-tabela-linha span", ".stx-performance-badge", ".stx-btn-primary", ".stx-btn-secondary", ".stx-select", ".stx-analise-secao-titulo", ".stx-empty"];
    const out: { sel: string; razao: number }[] = [];
    for (const s of sels) {
      const el = raiz.querySelector(s); if (!el) continue;
      const c = rgb(getComputedStyle(el).color); const f = fundo(el);
      const l1 = lum(c), l2 = lum(f);
      out.push({ sel: s, razao: Math.round(((Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05)) * 100) / 100 });
    }
    return out;
  });
}

for (const t of TELAS) {
  test(`${t.id} — sem estouro horizontal em 1920/1366/1024/768/390`, async ({ browser }) => {
    for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024], [390, 844]]) {
      const { ctx, page } = await novaPagina(browser, "admin", { w, h });
      await abrir(page, t.rota); if (t.aba) await clicar(page, t.aba);
      const r = await semEstouro(page);
      expect(r.sw, `${t.id} ${w}px: largura rolável ${r.sw} > ${r.cw}`).toBeLessThanOrEqual(r.cw + 1);
      await ctx.close();
    }
  });

  test(`${t.id} — toque 768×1024: abas, filtros e botões ≥ 44 px`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 768, h: 1024, toque: true });
    await abrir(page, t.rota); if (t.aba) await clicar(page, t.aba);
    const pequenos = await page.locator('[data-ui="precision"].pxan-root').evaluate((raiz) =>
      [...raiz.querySelectorAll(".stx-ind-tab, .stx-btn-primary, .stx-btn-secondary, .stx-select, .stx-input, .stx-pr-filtros-toggle")]
        .map((e) => ({ t: (e.textContent || "").trim().slice(0, 30), h: e.getBoundingClientRect().height }))
        .filter((x) => x.h > 0 && x.h < 44));
    expect(pequenos).toEqual([]);
    await ctx.close();
  });

  for (const tema of ["light", "dark"] as const) {
    test(`${t.id} — contraste ≥ 4,5:1 (${tema})`, async ({ browser }) => {
      const { ctx, page } = await novaPagina(browser, "admin", { tema });
      await abrir(page, t.rota); if (t.aba) await clicar(page, t.aba);
      const r = await contrastes(page);
      expect(r.length).toBeGreaterThan(4);
      expect(r.filter((x) => x.razao < 4.5), JSON.stringify(r)).toEqual([]);
      await ctx.close();
    });
  }
}

test("teclado — abas alcançáveis por Tab, foco visível e Enter troca a aba (Produtividade)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/producao-real/indicadores");
  const aba = page.locator(".stx-ind-tab", { hasText: "Máquinas" });
  await aba.focus();
  await page.keyboard.press("Shift+Tab"); await page.keyboard.press("Tab");
  const foco = await aba.evaluate((e) => ({ ativo: document.activeElement === e, outline: getComputedStyle(e).outlineStyle, largura: getComputedStyle(e).outlineWidth }));
  expect(foco.ativo).toBe(true);
  expect(foco.outline).not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(aba).toHaveClass(/active/);
  await expect(aba).toHaveAttribute("aria-pressed", "true");
  await ctx.close();
});
