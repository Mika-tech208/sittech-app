// Frente E — alvos de toque nas telas OPERACIONAIS (Apontamentos realizados e Faltas e Ausências) em 768×1024 e 1024×768 (hasTouch).
// Mínimos do Precision UI: 56 px nas ações operacionais e 64 px nas críticas (linhas da lista, Filtrar, REGULARIZAR, Registrar,
// FUNCIONÁRIO CHEGOU e o botão principal de cada modal). No ANTES só mede; no DEPOIS exige. Navegação global fica fora.
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, gravarRetrato, recriarBanco, filtrarDatas, ROTULO } from "./comum";

const CRITICOS = /^(Filtrar|REGULARIZAR APONTAMENTOS ANTERIORES|\+ Registrar ausência|FUNCIONÁRIO CHEGOU|Registrar ausência|Registrar atraso em aberto|Registrar \d+ dias?|Registrar chegada|Salvar alterações|Salvar correção|Editar apontamento|Editar ausência|Sim, excluir apontamento)$/;
type Alvo = { tela: string; texto: string; h: number; w: number; min: number };

async function medir(page: Page, tela: string): Promise<Alvo[]> {
  const brutos = await page.evaluate(() => {
    const vis = (e: Element) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden" && s.display !== "none"; };
    const fora = (e: Element) => !!e.closest(".pxn-topo, .pxn-lateral, .pxn-fundo, .pxn-trilha-raiz, .stx-topbar, .stx-intel-trigger, nav, aside, nextjs-portal, .stx-datepicker-popover");
    const els = [...document.querySelectorAll("button, select, input:not([type=checkbox]):not([type=radio]):not([type=hidden]), textarea, .stx-apr-row, label.stx-maquina-chip")];
    return els.filter((e) => vis(e) && !fora(e)).map((e) => {
      const r = e.getBoundingClientRect();
      const texto = (e.getAttribute("aria-label") || e.textContent || (e as HTMLInputElement).placeholder || e.tagName).replace(/\s+/g, " ").trim().slice(0, 60);
      return { texto, h: Math.round(r.height), w: Math.round(r.width), linha: e.classList.contains("stx-apr-row"), datepicker: !!e.closest(".stx-datepicker-campo") && e.tagName === "BUTTON" };
    });
  });
  return brutos.map((b) => ({ tela, texto: b.texto, h: b.h, w: b.w, min: b.linha || CRITICOS.test(b.texto) ? 64 : 56 }));
}

test.beforeAll(async () => { await recriarBanco("semente-op.sql"); });

for (const [w, h] of [[768, 1024], [1024, 768]] as const) {
  test(`alvos ≥ 56/64 px — ${w}×${h}`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w, h, toque: true, tema: "light" });
    const alvos: Alvo[] = [];
    await abrir(page, "/producao-real/apontamentos", ".stx-apr-row");
    await filtrarDatas(page, "01/12/2026", "01/12/2026");
    alvos.push(...await medir(page, "realizados + filtros"));
    await page.locator(".stx-apr-row").filter({ has: page.locator(".estado-produzindo") }).first().click();
    await page.waitForTimeout(1200);
    alvos.push(...await medir(page, "realizados: resumo"));
    await page.getByRole("button", { name: "Editar apontamento" }).click();
    await page.waitForTimeout(1200);
    alvos.push(...await medir(page, "realizados: editar"));
    await abrir(page, "/producao-real/ausencias");
    await filtrarDatas(page, "01/11/2026", "30/11/2026");
    alvos.push(...await medir(page, "ausências + filtros"));
    await page.locator(".stx-apr-row").first().click();
    await page.waitForTimeout(800);
    alvos.push(...await medir(page, "ausências: detalhe"));
    await page.getByRole("button", { name: "Editar ausência" }).click();
    alvos.push(...await medir(page, "ausências: editar"));
    await abrir(page, "/producao-real/ausencias");
    await page.getByRole("button", { name: "+ Registrar ausência" }).click();
    await page.locator(".stx-ap-modal-card select").nth(1).selectOption("atraso");
    await page.locator(".stx-ap-modal-card").getByText("Lançar vários dias de uma vez").click();
    await page.waitForTimeout(500);
    alvos.push(...await medir(page, "ausências: registrar (lote)"));
    const abaixo = alvos.filter((a) => a.h < a.min);
    gravarRetrato(`toque/${w}x${h}`, { total: alvos.length, abaixo: abaixo.length, menor: Math.min(...alvos.map((a) => a.h)), abaixoLista: abaixo, alvos });
    if (ROTULO !== "antes") expect(abaixo, "alvos abaixo do mínimo").toEqual([]);
    await ctx.close();
  });
}

test("teclado: linha da lista abre com Enter e Espaço, foco visível", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin", { tema: "light" });
  await abrir(page, "/producao-real/apontamentos", ".stx-apr-row");
  const linha = page.locator(".stx-apr-row").first();
  await linha.focus();
  const foco = await linha.evaluate((e) => ({ ativo: document.activeElement === e, contorno: getComputedStyle(e).outlineStyle }));
  gravarRetrato("toque/teclado", foco);
  if (ROTULO !== "antes") {
    expect(foco.ativo).toBe(true);
    await page.keyboard.press("Enter");
    await expect(page.locator(".stx-ap-modal-card")).toBeVisible();
    await page.locator(".stx-ap-modal-card").getByRole("button", { name: "Fechar" }).last().click();
    await linha.focus();
    await page.keyboard.press(" ");
    await expect(page.locator(".stx-ap-modal-card")).toBeVisible();
  }
  await ctx.close();
});
