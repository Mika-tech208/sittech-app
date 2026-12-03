// Refino de Produtos (Fase 5b): teclado, toque, nomes longos, valores extremos, metas em 2 grupos no tablet, cabeçalho fixo,
// contraste dos pausados (WCAG AA), ações com rótulo e a regra da V15 (sem Financeiro: "—" com aviso). Só leitura, exceto
// abrir/cancelar o formulário (nada é gravado). Mesmo ambiente isolado do produtos.e2e.ts.
import type { Browser, Page } from "@playwright/test";
import { test, expect, abrirProdutos, estadoDe, AGORA_E2E, type PerfilId } from "./comum";

test.describe.configure({ mode: "default" });

const LONGO = "Sintético — Suporte de fixação industrial reforçado com rosca dupla, acabamento zincado e embalagem individual para exportação";
const REF_LONGA = "SIN-LONGA-REFERENCIA-0001-EXPORTACAO";
const linha = (p: Page, nome: string) => p.getByTestId("produto-linha").filter({ has: p.getByRole("heading", { name: nome, exact: true }) });

async function abrir(browser: Browser, o: { w: number; h: number; tema?: "light" | "dark"; perfil?: PerfilId; toque?: boolean }) {
  const ctx = await browser.newContext({
    storageState: estadoDe(o.perfil ?? "admin"), viewport: { width: o.w, height: o.h }, locale: "pt-BR", timezoneId: "America/Sao_Paulo",
    serviceWorkers: "block", hasTouch: !!o.toque, isMobile: !!o.toque,
  });
  await ctx.addInitScript(([tema]) => { try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [o.tema ?? "light"] as const);
  const page = await ctx.newPage();
  await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
  await page.clock.setFixedTime(AGORA_E2E);
  await abrirProdutos(page);
  return { ctx, page };
}

const SEM_ESTOURO = async (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("teclado: Tab percorre Pausar → Editar → Excluir com foco visível; Enter em Editar abre a edição; foto abre e fecha com Esc e devolve o foco", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1366, h: 900 });
  const pino = linha(page, "Pino");
  await pino.getByTitle("Ver foto").focus();
  const nomes: string[] = [];
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Tab");
    nomes.push(await page.evaluate(() => document.activeElement?.getAttribute("aria-label") ?? ""));
    const contorno = await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle + "|" + getComputedStyle(document.activeElement!).boxShadow);
    expect(contorno, "foco visível").not.toBe("none|none");
  }
  expect(nomes).toEqual(["Pausar Pino", "Editar Pino", "Excluir Pino"]);
  // rótulo visível igual ao início do nome acessível (WCAG 2.5.3)
  for (const [r, n] of [["Pausar", "Pausar Pino"], ["Editar", "Editar Pino"], ["Excluir", "Excluir Pino"]]) {
    await expect(pino.getByRole("button", { name: n })).toHaveText(r);
  }
  await page.keyboard.press("Shift+Tab"); // volta para Editar
  await page.keyboard.press("Enter");
  await expect(page.getByRole("region", { name: "Editar produto" })).toBeVisible();
  await expect(page.getByPlaceholder("Ex: Suporte de fixação industrial")).toHaveValue("Pino");
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(page.getByRole("button", { name: "+ Novo produto" })).toBeVisible();
  // foto: Enter abre, foco no Fechar, Esc fecha e devolve o foco à miniatura
  const mini = linha(page, "Pino").getByTitle("Ver foto");
  await mini.focus();
  await page.keyboard.press("Enter");
  const dlg = page.getByTestId("visualizador-imagem");
  await expect(dlg).toBeVisible();
  await expect(page.getByRole("button", { name: "Fechar foto" })).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  await expect(mini).toBeFocused();
  // clique em qualquer lugar fecha (comportamento preservado)
  await mini.click();
  await expect(dlg).toBeVisible();
  await page.mouse.click(30, 300);
  await expect(dlg).toHaveCount(0);
  await ctx.close();
});

test("toque (390 e 768): ações com alvo ≥ 44 px e rótulo visível; toque em Editar abre o formulário; foto abre e fecha; sem rolagem lateral", async ({ browser }) => {
  for (const [w, h] of [[390, 844], [768, 1024]] as const) {
    const { ctx, page } = await abrir(browser, { w, h, toque: true });
    expect(await SEM_ESTOURO(page), `sem rolagem lateral em ${w}`).toBe(true);
    const pino = linha(page, "Pino");
    for (const n of ["Pausar Pino", "Editar Pino", "Excluir Pino"]) {
      const caixa = await pino.getByRole("button", { name: n }).boundingBox();
      expect(caixa!.height, `${n} em ${w}`).toBeGreaterThanOrEqual(44);
      expect(caixa!.width).toBeGreaterThanOrEqual(44);
    }
    await pino.getByTitle("Ver foto").tap();
    await expect(page.getByTestId("visualizador-imagem")).toBeVisible();
    await page.getByRole("button", { name: "Fechar foto" }).tap();
    await expect(page.getByTestId("visualizador-imagem")).toHaveCount(0);
    await pino.getByRole("button", { name: "Editar Pino" }).tap();
    await expect(page.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
    expect(await SEM_ESTOURO(page), `formulário sem rolagem lateral em ${w}`).toBe(true);
    await page.getByRole("button", { name: "Cancelar" }).tap();
    await ctx.close();
  }
});

test("nome e referência longos: na lista larga, nome em até 2 linhas e referência em 1 com reticências; texto completo no DOM, no title e ao focar a linha", async ({ browser }) => {
  for (const w of [1920, 1366]) {
    const { ctx, page } = await abrir(browser, { w, h: 1000 });
    const l = linha(page, LONGO);
    const nome = l.getByTestId("produto-nome");
    const ref = l.getByTestId("produto-ref");
    await expect(nome).toHaveText(LONGO);
    await expect(nome).toHaveAttribute("title", LONGO);
    await expect(ref).toHaveText(REF_LONGA);
    await expect(ref).toHaveAttribute("title", REF_LONGA);
    const altura = await nome.evaluate((e) => ({ c: e.clientHeight, s: e.scrollHeight, lh: parseFloat(getComputedStyle(e).lineHeight) }));
    expect(altura.c, `nome em no máx. 2 linhas em ${w}`).toBeLessThanOrEqual(Math.ceil(altura.lh * 2) + 1);
    if (w === 1920) {
      expect(altura.s).toBeGreaterThan(altura.c); // cortado com reticências
      expect(await ref.evaluate((e) => e.scrollWidth > e.clientWidth)).toBe(true);
    }
    await l.getByRole("button", { name: `Editar ${LONGO}` }).focus();
    const aberto = await nome.evaluate((e) => e.scrollHeight <= e.clientHeight + 1);
    expect(aberto, "com foco na linha o nome aparece inteiro").toBe(true);
    expect(await ref.evaluate((e) => e.scrollWidth <= e.clientWidth + 1)).toBe(true);
    await ctx.close();
  }
  // tablet/smartphone: sem corte (há espaço vertical)
  for (const [w, h] of [[768, 1024], [390, 844]] as const) {
    const { ctx, page } = await abrir(browser, { w, h });
    const nome = linha(page, LONGO).getByTestId("produto-nome");
    expect(await nome.evaluate((e) => e.scrollHeight <= e.clientHeight + 1)).toBe(true);
    await ctx.close();
  }
});

test("valores extremos: metas 1.000.000 sem sobreposição nem corte e valores financeiros tabulares à direita (1920, 1366, 768, 390)", async ({ browser }) => {
  for (const [w, h] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]] as const) {
    const { ctx, page } = await abrir(browser, { w, h });
    const l = linha(page, "Sintético — Valores extremos");
    await l.scrollIntoViewIfNeeded();
    const r = await l.evaluate((el) => {
      const caixas = [...el.querySelectorAll('[data-testid="etapa"]')].map((et) =>
        [...et.querySelectorAll('[data-testid="etapa-meta"]')].map((m) => {
          const v = m.querySelector('[data-testid="etapa-meta-valor"]')!;
          const b = v.getBoundingClientRect();
          return { t: v.textContent, l: b.left, r: b.right, top: b.top, cortado: v.scrollWidth > (v as HTMLElement).offsetWidth + 1 };
        }));
      const sobrepostos: string[] = [];
      for (const metas of caixas) for (let i = 0; i < metas.length; i++) for (let j = i + 1; j < metas.length; j++) {
        const a = metas[i], b = metas[j];
        if (Math.abs(a.top - b.top) < 4 && a.r > b.l - 4 && b.r > a.l - 4) sobrepostos.push(`${a.t}×${b.t}`);
      }
      const ec = [...el.querySelectorAll(".pxpr-ec__c")].map((c) => {
        const s = getComputedStyle(c);
        return { num: s.fontVariantNumeric, alinh: s.textAlign, display: s.display, jc: s.justifyContent };
      });
      return { valores: caixas.flat().map((c) => c.t), cortados: caixas.flat().filter((c) => c.cortado).length, sobrepostos, ec };
    });
    expect(r.valores.filter((v) => v === "1.000.000")).toHaveLength(6);
    expect(r.sobrepostos, `metas sobrepostas em ${w}`).toEqual([]);
    expect(r.cortados).toBe(0);
    for (const c of r.ec) {
      expect(c.num).toContain("tabular-nums");
      expect(c.display === "flex" ? c.jc === "space-between" : c.alinh === "right", `valor à direita em ${w}`).toBe(true);
    }
    expect(await SEM_ESTOURO(page)).toBe(true);
    await ctx.close();
  }
});

test("tablet 768: as 6 metas aparecem em 2 grupos de 3 (M1–M3 em cima, T1–T3 embaixo), nada oculto", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 768, h: 1024 });
  const grupos = await linha(page, "Pino").getByTestId("etapa").first().evaluate((et) => {
    const m = [...et.querySelectorAll('[data-testid="etapa-meta"]')].map((x) => ({ p: x.getAttribute("data-periodo"), top: Math.round(x.getBoundingClientRect().top), vis: (x as HTMLElement).offsetParent !== null, rot: getComputedStyle(x.querySelector(".pxpr-et__meta-p")!).display }));
    return m;
  });
  expect(grupos.map((g) => g.p)).toEqual(["M1", "M2", "M3", "T1", "T2", "T3"]);
  expect(grupos.every((g) => g.vis && g.rot !== "none")).toBe(true);
  expect(new Set(grupos.slice(0, 3).map((g) => g.top)).size).toBe(1);
  expect(new Set(grupos.slice(3).map((g) => g.top)).size).toBe(1);
  expect(grupos[3].top).toBeGreaterThan(grupos[0].top);
  await ctx.close();
});

test("cabeçalho das colunas fica fixo sob a barra superior durante a rolagem e alinhado às colunas (1920 e 1366)", async ({ browser }) => {
  for (const [w, h] of [[1920, 1080], [1366, 768]] as const) {
    const { ctx, page } = await abrir(browser, { w, h });
    await page.evaluate(() => window.scrollTo(0, 1600));
    await page.waitForTimeout(200);
    const r = await page.evaluate(() => {
      const hd = document.querySelector(".pxpr-hd")!;
      const topo = document.querySelector(".pxn-topo")!.getBoundingClientRect().bottom;
      const b = hd.getBoundingClientRect();
      const rotValor = [...hd.querySelectorAll(".pxpr-hd__ec > span")][0].getBoundingClientRect();
      const valor = document.querySelector('[data-testid="valor-recebido"]')!.closest(".pxpr-ec__c")!.getBoundingClientRect();
      const rotLucro = [...hd.querySelectorAll(".pxpr-hd__ec > span")][3].getBoundingClientRect();
      const lucro = document.querySelector('[data-testid="lucro-hora"]')!.closest(".pxpr-ec__c")!.getBoundingClientRect();
      return { top: b.top, topo, dValor: Math.abs(rotValor.right - valor.right), dLucro: Math.abs(rotLucro.right - lucro.right) };
    });
    expect(Math.abs(r.top - r.topo), `cabeçalho encostado na barra em ${w}`).toBeLessThanOrEqual(1);
    expect(r.dValor).toBeLessThanOrEqual(1);
    expect(r.dLucro).toBeLessThanOrEqual(1);
    if (w === 1920) {
      const dMeta = await page.evaluate(() => {
        const hd = [...document.querySelectorAll(".pxpr-hd__metas > span")].map((s) => s.getBoundingClientRect().right);
        const et = [...document.querySelector('[data-testid="etapa"]')!.querySelectorAll('[data-testid="etapa-meta"]')].map((s) => s.getBoundingClientRect().right);
        return Math.max(...hd.map((x, i) => Math.abs(x - et[i])));
      });
      expect(dMeta, "M1…T3 do cabeçalho alinhados às metas").toBeLessThanOrEqual(1);
    }
    await ctx.close();
  }
});

/** Contraste de todo texto visível dentro das linhas pausadas (cor do texto × primeiro fundo opaco). */
async function contrastesPausados(page: Page) {
  return page.evaluate(() => {
    const rgb = (s: string): [number, number, number, number] | null => {
      let m = s.match(/^rgba?\(([\d.]+),\s*([\d.]+),\s*([\d.]+)(?:,\s*([\d.]+))?\)/);
      if (m) return [+m[1], +m[2], +m[3], m[4] === undefined ? 1 : +m[4]];
      m = s.match(/^color\(srgb ([\d.e-]+) ([\d.e-]+) ([\d.e-]+)(?: \/ ([\d.]+))?\)/);
      if (m) return [+m[1] * 255, +m[2] * 255, +m[3] * 255, m[4] === undefined ? 1 : +m[4]];
      return null;
    };
    const lum = ([r, g, b]: number[]) => { const f = (c: number) => { c /= 255; return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
    const fundo = (el: Element | null): number[] => {
      for (let e = el; e; e = e.parentElement) { const c = rgb(getComputedStyle(e).backgroundColor); if (c && c[3] > 0.5) return c; }
      return [255, 255, 255, 1];
    };
    const out: { texto: string; razao: number }[] = [];
    for (const l of document.querySelectorAll("[data-pausado]")) {
      const walker = document.createTreeWalker(l, NodeFilter.SHOW_TEXT);
      for (let n = walker.nextNode(); n; n = walker.nextNode()) {
        const el = n.parentElement!;
        const t = (n.textContent || "").trim();
        if (!t || el.closest(".px-sr-only,[aria-hidden=true]")) continue;
        const r = el.getBoundingClientRect();
        if (r.width < 2 || r.height < 2) continue;
        const c = rgb(getComputedStyle(el).color);
        if (!c) { out.push({ texto: t + " (cor ilegível: " + getComputedStyle(el).color + ")", razao: 0 }); continue; }
        const L1 = lum(c), L2 = lum(fundo(el));
        out.push({ texto: t, razao: Math.round(((Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05)) * 100) / 100 });
      }
    }
    return out;
  });
}

test("pausados: todo texto com contraste ≥ 4,5:1 (WCAG AA) no claro e no escuro; sem tom de destaque", async ({ browser }) => {
  for (const tema of ["light", "dark"] as const) {
    const { ctx, page } = await abrir(browser, { w: 1366, h: 900, tema });
    const r = await contrastesPausados(page);
    expect(r.length).toBeGreaterThan(20);
    const ruins = r.filter((x) => x.razao < 4.5);
    expect(ruins, `contraste abaixo de 4,5 (${tema}); mínimo ${Math.min(...r.map((x) => x.razao))}`).toEqual([]);
    await expect(page.locator("[data-pausado] [data-tom]")).toHaveCount(0);
    await ctx.close();
  }
});

test("V15: perfil só Produtos vê custo, margem e lucro/hora como '—' com o aviso; nunca R$ 0,00 nem margem 100%", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1366, h: 900, perfil: "produtos" });
  await expect(page.getByTestId("aviso-preco-oculto")).toBeVisible();
  for (const id of ["custo", "margem", "lucro-hora"]) {
    const textos = await page.getByTestId(id).allTextContents();
    expect(textos.length).toBeGreaterThan(20);
    expect(new Set(textos.map((t) => t.trim()))).toEqual(new Set(["—"]));
  }
  const corpo = await page.locator("[data-ui=precision].pxpr-root").innerText();
  expect(corpo).not.toContain("R$ 0,00");
  expect(corpo).not.toMatch(/\b100%/);
  await expect(page.getByText("Lucro/hora ↓")).toHaveCount(0);
  await ctx.close();
});

test("cadastro e edição com a mesma estrutura: título, campos, foto, fluxo e botões; cadastro vazio orienta a adicionar etapa", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1366, h: 900 });
  await page.getByRole("button", { name: "+ Novo produto" }).click();
  const novo = page.getByRole("region", { name: "Novo produto" });
  await expect(novo.getByText("Nenhuma etapa ainda.", { exact: false })).toBeVisible();
  const campos = async (s: import("@playwright/test").Locator) => ({
    rotulos: await s.locator(".px-field__label, .pxpr-foto__l, .pxpr-fluxo__t").allTextContents(),
  });
  const c1 = await campos(novo);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await linha(page, "Pino").getByRole("button", { name: "Editar Pino" }).click();
  const ed = page.getByRole("region", { name: "Editar produto" });
  await expect(ed.getByRole("button", { name: "Remover etapa" }).first()).toBeVisible();
  const c2 = await campos(ed);
  // edição tem as mesmas seções do cadastro (+ os rótulos dos campos de cada etapa)
  for (const r of c1.rotulos) expect(c2.rotulos).toContain(r);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await ctx.close();
});
