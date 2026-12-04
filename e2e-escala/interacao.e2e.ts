// INTERAÇÃO da tela nova (depois): teclado, toque, cabeçalho/1ª coluna fixos, estouro horizontal, nomes longos e tema.
// Só leitura: os modais são abertos e fechados sem salvar. Cenário LEGADO quando precisa de grade clicável (restaurado no fim).
import { test, expect, novaPagina, abrirEscala, avancarSemanas, escolherDia, psqlArquivo } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const celulasClicaveis = (p: Page) => p.locator('[data-testid="esc-celula"][data-clicavel="true"]');
const dialogoTroca = (p: Page) => p.getByRole("dialog", { name: "Trocar funcionários" });

test("plano futuro (cenário PROD): nenhuma célula clicável, nenhuma <button> na grade", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin", { w: 1920, h: 1080 });
  await abrirEscala(page);
  for (const semana of [0, 1, 2]) {
    if (semana) await avancarSemanas(page, 1);
    await expect(page.locator('[data-testid="esc-celula"]').first()).toBeVisible();
    expect(await celulasClicaveis(page).count()).toBe(0);
    expect(await page.locator('[data-testid="esc-grade"] tbody button').count()).toBe(0);
  }
  await ctx.close();
});

test.describe("cenário legado (grade clicável)", () => {
  test.beforeAll(() => { psqlArquivo("cenario-legado.sql"); });
  test.afterAll(() => { psqlArquivo("restaurar-cenario.sql"); });

  test("teclado: Tab chega à grade e às células; Enter/Espaço abrem a troca; Esc fecha e o foco volta para a célula", async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1920, h: 1080 });
    await abrirEscala(page);
    await avancarSemanas(page, 1);
    // dias: segmentado acionável por teclado (aria-pressed muda)
    const ter = page.getByRole("button", { name: /^ter\., 08\/12/ });
    await ter.focus();
    await page.keyboard.press("Enter");
    await expect(ter).toHaveAttribute("aria-pressed", "true");
    const seg = page.getByRole("button", { name: /^seg\., 07\/12/ });
    await seg.focus();
    await page.keyboard.press("Space");
    await expect(seg).toHaveAttribute("aria-pressed", "true");
    // a região da grade é focável (rolagem por teclado) e a próxima tabulação cai numa célula clicável
    await page.locator('[data-testid="esc-grade"]').focus();
    await page.keyboard.press("Tab");
    const ativo = await page.evaluate(() => ({ testid: document.activeElement?.getAttribute("data-testid"), clicavel: document.activeElement?.getAttribute("data-clicavel"), tag: document.activeElement?.tagName }));
    expect(ativo).toEqual({ testid: "esc-celula", clicavel: "true", tag: "BUTTON" });
    // foco visível
    const contorno = await page.evaluate(() => getComputedStyle(document.activeElement as Element).outlineStyle);
    expect(contorno).not.toBe("none");
    const celula = celulasClicaveis(page).first();
    await celula.focus();
    await page.keyboard.press("Enter");
    await expect(dialogoTroca(page)).toBeVisible();
    // foco dentro do diálogo
    expect(await page.evaluate(() => !!document.activeElement?.closest("dialog"))).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialogoTroca(page)).toHaveCount(0);
    expect(await celula.evaluate((el) => el === document.activeElement)).toBe(true);
    await page.keyboard.press("Space");
    await expect(dialogoTroca(page)).toBeVisible();
    await page.getByRole("button", { name: "Cancelar" }).click();
    await expect(dialogoTroca(page)).toHaveCount(0);
    await ctx.close();
  });

  // refino (Fase 7): também no tablet deitado (1024×768)
  for (const [tw, th] of [[768, 1024], [1024, 768]] as const) test(`toque (tablet ${tw}×${th}): tocar a célula abre a troca; alvos ≥ 44 px; Cancelar fecha`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: tw, h: th, toque: true });
    await abrirEscala(page);
    await avancarSemanas(page, 1);
    const alturas = await page.locator('[data-testid="esc-dia"], [data-testid="esc-acao"]').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(Math.min(...alturas)).toBeGreaterThanOrEqual(44);
    const celula = celulasClicaveis(page).first();
    const alturaCelula = (await celula.boundingBox())!.height;
    expect(alturaCelula).toBeGreaterThanOrEqual(44);
    await celula.tap();
    await expect(dialogoTroca(page)).toBeVisible();
    const botoes = await dialogoTroca(page).getByRole("button").evaluateAll((els) => els.map((e) => ({ t: (e.textContent || e.getAttribute("aria-label") || "").trim(), h: Math.round(e.getBoundingClientRect().height), w: Math.round(e.getBoundingClientRect().width) })));
    for (const b of botoes) expect(Math.min(b.h, b.w), JSON.stringify(b)).toBeGreaterThanOrEqual(44);
    const campos = await dialogoTroca(page).locator("select, input").evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().height)));
    expect(Math.min(...campos)).toBeGreaterThanOrEqual(44);
    await dialogoTroca(page).getByRole("button", { name: "Cancelar" }).tap();
    await expect(dialogoTroca(page)).toHaveCount(0);
    await ctx.close();
  });

  test("tornar indisponível: modal abre pelo teclado, Esc fecha e nada é gravado", async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768 });
    await abrirEscala(page);
    const botao = page.locator('[data-testid="esc-recurso"]').filter({ has: page.getByText("Embalagem 17", { exact: true }) }).getByRole("button", { name: "Tornar indisponível" });
    await botao.focus();
    await page.keyboard.press("Enter");
    const dlg = page.getByRole("dialog", { name: "Tornar indisponível" });
    await expect(dlg).toBeVisible();
    await expect(dlg.getByLabel("Motivo", { exact: true })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dlg).toHaveCount(0);
    expect(await botao.evaluate((el) => el === document.activeElement)).toBe(true);
    await ctx.close();
  });
});

for (const [w, h] of [[1920, 1080], [1366, 768], [1024, 768], [768, 1024]] as const) {
  test(`${w}×${h}: sem estouro horizontal da página; cabeçalho e 1ª coluna fixos ao rolar a grade (50 pessoas)`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w, h });
    await abrirEscala(page);
    await avancarSemanas(page, 2);
    await expect(page.locator('[data-testid="esc-linha"]')).toHaveCount(50);
    const estouro = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(estouro).toBeLessThanOrEqual(0);
    const grade = page.locator('[data-testid="esc-grade"]');
    await grade.scrollIntoViewIfNeeded();
    await grade.evaluate((el) => { el.scrollTop = 900; el.scrollLeft = 400; });
    await page.waitForTimeout(200);
    const m = await grade.evaluate((el) => {
      const g = el.getBoundingClientRect();
      const th = el.querySelector("thead th")!.getBoundingClientRect();
      const linhas = [...el.querySelectorAll('tbody [data-testid="esc-funcionario"]')].map((x) => x.getBoundingClientRect()).filter((r) => r.bottom > g.top + 60 && r.top < g.bottom);
      const quina = document.elementFromPoint(g.left + 8, g.top + 8)?.closest("th"); // refino: o canto "Funcionário" fica POR CIMA dos outros cabeçalhos
      return { rolouV: el.scrollTop > 0, rolouH: el.scrollLeft, topoCab: Math.round(th.top - g.top), esqCab: Math.round(th.left - g.left), esqNome: Math.round(linhas[0].left - g.left), cantoVisivel: quina === el.querySelector("thead th") };
    });
    expect(m.rolouV).toBe(true);
    expect(m.topoCab).toBeLessThanOrEqual(1);
    if (m.rolouH > 0) { expect(m.esqCab).toBeLessThanOrEqual(1); expect(m.esqNome).toBeLessThanOrEqual(1); expect(m.cantoVisivel, "canto Funcionário visível").toBe(true); }
    await ctx.close();
  });
}

// Refino (Fase 7): o nome completo aparece sem corte (quebra em linhas; o title continua). Antes: corte em 2 linhas + title.
test("nomes longos (1366): nome completo visível (quebra sem corte) e no title; posto longo quebra sem estourar a célula", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768 });
  await abrirEscala(page);
  await escolherDia(page, "qua., 02/12");
  const nome = page.locator('[data-testid="esc-funcionario"]').filter({ hasText: "Pessoa Sintética 03" });
  await expect(nome).toHaveAttribute("title", "Pessoa Sintética 03 Maria Aparecida dos Santos Albuquerque Ferreira");
  const vis = await nome.locator("span").evaluate((el) => ({ cortado: el.scrollHeight > el.clientHeight + 1 || el.scrollWidth > el.clientWidth + 1, texto: (el as HTMLElement).innerText.replace(/\s+/g, " ").trim() }));
  expect(vis.cortado).toBe(false);
  expect(vis.texto).toBe("Pessoa Sintética 03 Maria Aparecida dos Santos Albuquerque Ferreira");
  const estouros = await page.locator('[data-testid="esc-celula"]').evaluateAll((els) => els.filter((e) => e.scrollWidth > e.clientWidth + 1).length);
  expect(estouros).toBe(0);
  await ctx.close();
});

for (const tema of ["light", "dark"] as const) {
  test(`tema ${tema}: texto da grade legível sobre o fundo (contraste ≥ 4,5:1)`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 768, tema });
    await abrirEscala(page);
    const r = await page.evaluate(() => {
      const rgb = (s: string) => (s.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      // refino (Fase 7): fundo semitransparente (rgba, ex.: verde-lavado do escuro) é composto sobre o fundo de baixo, em vez de lido como opaco
      const fundo = (el: Element | null): number[] => {
        const camadas: { c: number[]; a: number }[] = [];
        while (el) {
          const s = getComputedStyle(el).backgroundColor;
          const n = (s.match(/[\d.]+/g) || []).map(Number);
          const a = /^rgba/.test(s) ? n[3] : s === "transparent" ? 0 : 1;
          if (a > 0) { camadas.push({ c: n.slice(0, 3), a }); if (a >= 1) break; }
          el = el.parentElement;
        }
        let base = camadas.length && camadas[camadas.length - 1].a >= 1 ? camadas.pop()!.c : [255, 255, 255];
        for (const k of camadas.reverse()) base = base.map((v, i) => k.c[i] * k.a + v * (1 - k.a));
        return base;
      };
      const cr = (el: Element) => { const a = lum(rgb(getComputedStyle(el).color)), b = lum(fundo(el)); return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05); };
      const alvos = ['[data-testid="esc-funcionario"]', ".pxesc-cel__maq", ".pxesc-cel__det", '[data-testid="esc-periodo"]', '[data-testid="esc-status"]', '[data-testid="esc-recurso-nome"]', ".pxesc-cel__op", ".pxesc-dist__pc", ".pxesc-grade__nl-selo", ".pxesc-grade__estado--passado", ".pxesc-grade__estado--atual", ".pxesc-grade__estado--futuro", ".pxesc-cel--passado .pxesc-cel__op", ".pxesc-cel--atual .pxesc-cel__op", ".pxesc-cel--futuro .pxesc-cel__op"];
      return Object.fromEntries(alvos.map((s) => [s, Math.round(cr(document.querySelector(s)!) * 100) / 100]));
    });
    for (const [sel, c] of Object.entries(r)) expect(c, sel).toBeGreaterThanOrEqual(4.5);
    await ctx.close();
  });
}
