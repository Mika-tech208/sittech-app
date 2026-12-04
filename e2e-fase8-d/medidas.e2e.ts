// Fase 8 / Frente D — MEDIDAS de layout, toque, teclado, contraste (axe-core, regra color-contrast) e console, ANTES e DEPOIS.
// Não compara conteúdo (isso é o estado/gravações); só registra números em retratos/<rotulo>/medidas/*.json.
import path from "node:path";
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, gravarRetrato, recriarBanco, FASE0, type Tema } from "./comum";

// banco recriado (semente): ANTES e DEPOIS medem os mesmos dados
test.beforeAll(async () => { await recriarBanco(); });

const AXE = path.join(FASE0, "node_modules", "axe-core", "axe.min.js");
const VIEWS = [
  { id: "1920", w: 1920, h: 1080, toque: false },
  { id: "1366", w: 1366, h: 900, toque: false },
  { id: "tablet768", w: 768, h: 1024, toque: true },
  { id: "tablet1024", w: 1024, h: 768, toque: true },
  { id: "celular390", w: 390, h: 844, toque: true },
];
const TEMAS: Tema[] = ["light", "dark"];
const g = (nome: string, d: unknown) => gravarRetrato(`medidas/${nome}`, d);

async function contraste(page: Page) {
  await page.addScriptTag({ path: AXE });
  return page.evaluate(async () => {
    // @ts-expect-error axe global injetado
    const r = await window.axe.run({ include: [['[data-ui="precision"]']], exclude: [[".pxn-topo"], [".pxn-lateral"], ["nav"], ["aside"]] }, { runOnly: ["color-contrast"] });
    return { verificados: r.passes.reduce((n: number, p: { nodes: unknown[] }) => n + p.nodes.length, 0), violacoes: r.violations.flatMap((v: { nodes: { target: string[]; any: { data?: { contrastRatio?: number; expectedContrastRatio?: string } }[] }[] }) =>
      v.nodes.map((n) => ({ alvo: n.target.join(" "), razao: n.any[0]?.data?.contrastRatio, esperado: n.any[0]?.data?.expectedContrastRatio }))) };
  });
}
/** Alvos clicáveis visíveis (botões, links, campos) dentro de um seletor e o menor lado de cada um. */
async function alvos(page: Page, escopo: string) {
  return page.locator(escopo).evaluateAll((raizes) => {
    const out: { t: string; w: number; h: number }[] = [];
    for (const r of raizes) for (const e of r.querySelectorAll("button, a[href], input, select, [role=button], [tabindex='0']")) {
      const b = (e as HTMLElement).getBoundingClientRect(); if (!b.width || !b.height) continue;
      const cs = getComputedStyle(e); if (cs.visibility === "hidden" || cs.display === "none") continue;
      out.push({ t: ((e.textContent || (e as HTMLInputElement).placeholder || e.getAttribute("title") || e.tagName) as string).replace(/\s+/g, " ").trim().slice(0, 40), w: Math.round(b.width), h: Math.round(b.height) });
    }
    return out;
  });
}
const resumoAlvos = (a: { t: string; w: number; h: number }[], min: number) => ({ total: a.length, abaixo: a.filter((x) => Math.min(x.w, x.h) < min).length, menor: a.length ? Math.min(...a.map((x) => Math.min(x.w, x.h))) : null, exemplos: a.filter((x) => Math.min(x.w, x.h) < min).slice(0, 6) });

async function medirMaquinas(page: Page) {
  return page.evaluate(() => {
    const linhas = [...document.querySelectorAll(".stx-entry")] as HTMLElement[];
    const alt = linhas.map((l) => Math.round(l.getBoundingClientRect().height));
    const sec = document.querySelector(".stx-section")!.getBoundingClientRect();
    const l0 = linhas[0];
    const posicoes = l0 ? {
      nome: Math.round((l0.querySelector(".pxcad-maq-nome, .stx-entry-desc") as HTMLElement).getBoundingClientRect().left - l0.getBoundingClientRect().left),
      operacao: Math.round((l0.querySelector(".stx-entry-meta") as HTMLElement).getBoundingClientRect().left - l0.getBoundingClientRect().left),
      operacaoTopo: Math.round((l0.querySelector(".stx-entry-meta") as HTMLElement).getBoundingClientRect().top - l0.getBoundingClientRect().top),
      produtos: Math.round((l0.querySelector(".stx-badge.blueprint") as HTMLElement).getBoundingClientRect().left - l0.getBoundingClientRect().left),
      acoes: Math.round((l0.querySelector(".stx-entry-right") as HTMLElement).getBoundingClientRect().left - l0.getBoundingClientRect().left),
      larguraLinha: Math.round(l0.getBoundingClientRect().width),
    } : null;
    // colunas alinhadas: a operação e o nº de produtos começam no mesmo x em todas as linhas?
    const xs = (sel: string) => new Set(linhas.map((l) => Math.round((l.querySelector(sel) as HTMLElement).getBoundingClientRect().left))).size;
    return { linhas: linhas.length, alturaMedia: Math.round(alt.reduce((a, b) => a + b, 0) / (alt.length || 1)), alturaMax: Math.max(...alt), larguraSecao: Math.round(sec.width),
      posicoes, xDistintosOperacao: xs(".stx-entry-meta"), xDistintosProdutos: xs(".stx-badge.blueprint"), rolagemHorizontal: document.documentElement.scrollWidth > window.innerWidth };
  });
}
async function medirPermissoes(page: Page) {
  return page.evaluate(() => {
    const grupos = [...document.querySelectorAll(".stx-permissoes-grupo-titulo")].map((t) => t.parentElement) as HTMLElement[]; // o bloco de cada grupo (antes e depois)
    // altura do CONTEÚDO de cada grupo (do topo do grupo ao fim do último item), não da caixa esticada pela grade
    const g = grupos.map((d) => { const b = d.getBoundingClientRect(); const its = [...d.querySelectorAll(".stx-permissoes-item")]; const fim = its.length ? Math.max(...its.map((i) => i.getBoundingClientRect().bottom)) : b.bottom; return { titulo: d.querySelector(".stx-permissoes-grupo-titulo")?.textContent, x: Math.round(b.left), y: Math.round(b.top), w: Math.round(b.width), h: Math.round(fim - b.top) }; });
    const area = document.querySelector(".stx-permissoes-grupos")!.getBoundingClientRect();
    const itens = [...document.querySelectorAll(".stx-permissoes-item")] as HTMLElement[];
    // colunas visuais = x distintos das CAIXAS DE PERMISSÃO; cada coluna mede do topo da área ao fim do seu último item.
    // desequilíbrio = coluna mais alta ÷ coluna mais baixa (1,0 = todas iguais)
    const colunas = new Map<number, number>();
    for (const i of itens) { const b = i.getBoundingClientRect(); const x = Math.round(b.left / 4) * 4; colunas.set(x, Math.max(colunas.get(x) ?? 0, Math.round(b.bottom - area.top))); }
    const alturas = [...colunas.values()];
    // ocupação = soma das áreas das caixas de permissão ÷ área do bloco de permissões (quanto do bloco é vazio)
    const ocupacao = Math.round(itens.reduce((s, i) => { const b = i.getBoundingClientRect(); return s + b.width * b.height; }, 0) / (area.width * area.height) * 100) / 100;
    const truncados = itens.filter((i) => i.scrollWidth > i.clientWidth + 1).length;
    const alvoMin = Math.min(...itens.map((i) => Math.min(i.getBoundingClientRect().height, i.getBoundingClientRect().width)));
    return { grupos: g, alturaArea: Math.round(area.height), larguraArea: Math.round(area.width), colunasVisuais: alturas.length, alturasColunas: alturas, ocupacao,
      desequilibrio: alturas.length ? Math.round(Math.max(...alturas) / Math.max(1, Math.min(...alturas)) * 100) / 100 : null, truncados, alvoMinItem: Math.round(alvoMin) };
  });
}
async function medirRelatorios(page: Page) {
  return page.evaluate(() => {
    const t = document.querySelector(".stx-rel-tabela") as HTMLTableElement | null;
    if (!t || !t.getBoundingClientRect().width) return { tabelaVisivel: false };
    const trs = [...t.querySelectorAll("tbody > tr:not(.stx-rel-versoes)")] as HTMLElement[];
    const alt = trs.map((r) => Math.round(r.getBoundingClientRect().height));
    const ths = [...t.querySelectorAll("thead th")] as HTMLElement[];
    const cortados = ths.filter((h) => h.scrollWidth > h.clientWidth + 1).map((h) => h.textContent);
    // cabeçalho escondido atrás da coluna Ações fixa (sticky): th cujo retângulo cruza o da última coluna
    const ultima = ths[ths.length - 1].getBoundingClientRect();
    const sob = ths.slice(0, -1).filter((h) => { const b = h.getBoundingClientRect(); return b.right > ultima.left + 1 && b.left < ultima.right; }).map((h) => h.textContent);
    const quebrados = ths.filter((h) => { const rg = document.createRange(); rg.selectNodeContents(h); return new Set([...rg.getClientRects()].map((r) => Math.round(r.top))).size > 1; }).map((h) => h.textContent);
    // alinhamento: x do texto do th × x do conteúdo da 1ª célula da coluna
    const r0 = trs[0];
    const desal = r0 ? ths.map((h, i) => { const td = r0.children[i] as HTMLElement; const rg = document.createRange(); rg.selectNodeContents(td); const a = rg.getBoundingClientRect().left; const rh = document.createRange(); rh.selectNodeContents(h); return Math.abs(Math.round(rh.getBoundingClientRect().left - a)); }) : [];
    const scroll = document.querySelector(".stx-rel-scroll") as HTMLElement;
    const acoesUltima = r0 ? [...(r0.lastElementChild as HTMLElement).querySelectorAll("button, a")].map((e) => { const b = e.getBoundingClientRect(); return { t: e.textContent, w: Math.round(b.width), h: Math.round(b.height), y: Math.round(b.top) }; }) : [];
    return { tabelaVisivel: true, linhas: trs.length, alturaMedia: Math.round(alt.reduce((a, b) => a + b, 0) / (alt.length || 1)), alturaMax: Math.max(...alt), alturaMin: Math.min(...alt),
      cabecalhosCortados: cortados, cabecalhosSobAcoes: sob, cabecalhosEmDuasLinhas: quebrados, desalinhamentoPx: desal, rolagemTabela: scroll.scrollWidth > scroll.clientWidth,
      larguraTabela: Math.round(t.getBoundingClientRect().width), larguraColunas: ths.map((h) => Math.round(h.getBoundingClientRect().width)), larguraArea: Math.round(scroll.clientWidth), acoesPrimeiraLinha: acoesUltima };
  });
}

for (const v of VIEWS) {
  for (const tema of TEMAS) {
    test(`medidas ${v.id} ${tema}`, async ({ browser }) => {
      const { ctx, page } = await novaPagina(browser, "admin", { w: v.w, h: v.h, tema, toque: v.toque });
      const erros: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") erros.push(m.text().slice(0, 200)); });
      page.on("pageerror", (e) => erros.push("pageerror: " + e.message.slice(0, 200)));
      const r: Record<string, unknown> = {};
      // Máquinas
      await abrir(page, "/maquinas", ".stx-entry");
      r.maquinas = await medirMaquinas(page);
      r.maquinasAlvos = resumoAlvos(await alvos(page, '[data-ui="precision"] .stx-section'), v.toque ? 44 : 24);
      r.maquinasContraste = await contraste(page);
      // Usuários: formulário de edição de um usuário comum (todas as permissões visíveis)
      await abrir(page, "/?aba=usuarios", ".stx-entry");
      await page.locator(".stx-entry").filter({ hasText: "usuario2@e2e.invalid" }).first().locator('button[title="Editar"]').click();
      await page.waitForTimeout(900);
      r.permissoes = await medirPermissoes(page);
      r.usuariosContraste = await contraste(page);
      // Relatórios
      await abrir(page, "/relatorios", ".stx-rel-secao");
      await page.locator(".stx-rel-tabela tbody tr, .stx-rel-card").filter({ visible: true }).first().waitFor({ timeout: 60_000 });
      await page.waitForTimeout(1200);
      r.relatorios = await medirRelatorios(page);
      r.relatoriosAlvos56 = resumoAlvos(await alvos(page, '[data-ui="precision"] .stx-rel-acoes, [data-ui="precision"] .stx-rel-paginacao, [data-ui="precision"] .stx-rel-filtros'), 56);
      r.relatoriosContraste = await contraste(page);
      r.console = erros;
      g(`${v.id}-${tema}`, r);
      await ctx.close();
    });
  }
}

test("teclado — Máquinas, Usuários e Relatórios (1366)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin", { w: 1366, h: 900, tema: "light" });
  const r: Record<string, unknown> = {};
  await abrir(page, "/maquinas", ".stx-entry");
  // Tab até a 1ª linha (ou o 1º botão dela) e Enter: a linha expande?
  const foco: string[] = [];
  for (let i = 0; i < 40; i++) {
    await page.keyboard.press("Tab");
    const d = await page.evaluate(() => { const a = document.activeElement as HTMLElement; return { cls: a.className || a.tagName, t: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 30), naLinha: !!a.closest(".stx-entry"), linha: a.classList.contains("stx-entry"), contorno: getComputedStyle(a).outlineStyle !== "none" && getComputedStyle(a).outlineWidth !== "0px" }; });
    foco.push(`${d.cls}|${d.t}|${d.contorno ? "contorno" : "sem-contorno"}`);
    if (d.linha) break;
  }
  r.maquinasFoco = foco;
  const linhaFocada = await page.evaluate(() => document.activeElement?.classList.contains("stx-entry") ?? false);
  r.maquinasLinhaRecebeFoco = linhaFocada;
  if (linhaFocada) {
    await page.keyboard.press("Enter"); await page.waitForTimeout(300);
    r.maquinasEnterExpande = await page.locator(".stx-maquina-usos").count();
    await page.keyboard.press(" "); await page.waitForTimeout(300);
    r.maquinasEspacoRecolhe = (await page.locator(".stx-maquina-usos").count()) === 0;
  }
  // Usuários: Tab percorre as caixas de permissão na ordem do DOM e Espaço marca
  await abrir(page, "/?aba=usuarios", ".stx-entry");
  await page.getByRole("button", { name: "+ Novo usuário" }).click();
  await page.locator(".stx-permissoes-item input").first().focus();
  const ordem: string[] = [];
  for (let i = 0; i < 20; i++) {
    const t = await page.evaluate(() => { const a = document.activeElement as HTMLElement; return a.closest(".stx-permissoes-item") ? (a.closest(".stx-permissoes-item")!.textContent || "").replace(/\s+/g, " ").trim() : null; });
    if (!t) break; ordem.push(t); await page.keyboard.press("Tab");
  }
  r.usuariosOrdemTab = ordem;
  await page.locator(".stx-permissoes-item input").first().focus();
  await page.keyboard.press(" ");
  r.usuariosEspacoMarca = await page.locator(".stx-permissoes-item input").first().isChecked();
  r.usuariosFocoVisivel = await page.evaluate(() => { const a = document.activeElement as HTMLElement; const cs = getComputedStyle(a); return cs.outlineStyle !== "none" && cs.outlineWidth !== "0px"; });
  // Relatórios: as ações são alcançáveis por Tab
  await abrir(page, "/relatorios", ".stx-rel-tabela");
  const acoes: string[] = [];
  for (let i = 0; i < 30; i++) {
    await page.keyboard.press("Tab");
    const t = await page.evaluate(() => { const a = document.activeElement as HTMLElement; return a.closest(".stx-rel-acoes") ? (a.textContent || "").trim() : null; });
    if (t) acoes.push(t);
    if (acoes.length >= 4) break;
  }
  r.relatoriosAcoesPorTab = acoes;
  g("teclado", r);
  await ctx.close();
});
