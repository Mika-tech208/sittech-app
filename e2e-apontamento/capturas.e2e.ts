// Capturas ANTES (988cc99) e DEPOIS (redesign): mesma lista, mesmos dados, perfil e relógio. Pasta: <PASTA_IMAGENS>/<rotulo>/.
import { test, expect, recriarBanco, novaPagina, abrirPainel, abrirRealizados, irParaPeriodo, foto, type Tema, type PerfilId } from "./comum";
import type { Page, Route } from "@playwright/test";

test.describe.configure({ mode: "serial" });
test.beforeAll(async () => { await recriarBanco(22); });
const tile = (p: Page, nome: string) => p.locator(".stx-ap-tile").filter({ has: p.locator(".stx-ap-tile-nome", { hasText: new RegExp(`^${nome.replace(/[()]/g, "\\$&")}$`) }) });

type Tela = { nome: string; w: number; h: number; tema: Tema; perfil?: PerfilId; inteira?: boolean; rota?: "painel" | "realizados"; antes?: (p: Page) => Promise<void>; semEsperar?: boolean };
async function cap(browser: import("@playwright/test").Browser, t: Tela) {
  const { ctx, page } = await novaPagina(browser, t.perfil ?? "admin", { w: t.w, h: t.h, tema: t.tema });
  if (t.antes && t.semEsperar) await t.antes(page);
  else {
    if (t.rota === "realizados") await abrirRealizados(page); else await abrirPainel(page);
    if (t.antes) await t.antes(page);
  }
  await page.mouse.move(t.w - 2, t.h - 2);
  await page.waitForTimeout(500);
  await foto(page, t.nome, { inteira: t.inteira });
  await ctx.close();
}

const RESOLUCOES: [string, number, number, Tema][] = [
  ["01-tablet-768x1024-claro", 768, 1024, "light"], ["02-tablet-768x1024-escuro", 768, 1024, "dark"],
  ["03-tablet-1024x768-claro", 1024, 768, "light"], ["04-tablet-1024x768-escuro", 1024, 768, "dark"],
  ["05-1366-claro", 1366, 768, "light"], ["06-1366-escuro", 1366, 768, "dark"],
  ["07-1920-claro", 1920, 1080, "light"], ["08-1920-escuro", 1920, 1080, "dark"],
  ["09-smartphone-390-claro", 390, 844, "light"], ["10-smartphone-390-escuro", 390, 844, "dark"],
];

test("grades 30 e 50 máquinas (nomes longos)", async ({ browser }) => {
  for (const n of [30, 50] as const) {
    await recriarBanco(n);
    await cap(browser, { nome: `20-grade-${n}-1920-claro`, w: 1920, h: 1080, tema: "light", inteira: true });
    await cap(browser, { nome: `21-grade-${n}-tablet-768-claro`, w: 768, h: 1024, tema: "light", inteira: true });
    await cap(browser, { nome: `22-grade-${n}-1024x768-escuro`, w: 1024, h: 768, tema: "dark", inteira: true });
    await cap(browser, { nome: `23-grade-${n}-390-claro`, w: 390, h: 844, tema: "light", inteira: n === 30 });
  }
  await recriarBanco(22);
});

test("resoluções (grade de 22, período atual)", async ({ browser }) => {
  for (const [nome, w, h, tema] of RESOLUCOES) await cap(browser, { nome, w, h, tema });
  await cap(browser, { nome: "11-grade-22-1920-claro-inteira", w: 1920, h: 1080, tema: "light", inteira: true });
  await cap(browser, { nome: "12-grade-22-tablet-768-escuro-inteira", w: 768, h: 1024, tema: "dark", inteira: true });
});

test("formulários e modais (tablet 768×1024)", async ({ browser }) => {
  const T = { w: 768, h: 1024, tema: "light" as Tema };
  await cap(browser, { ...T, nome: "30-modal-escolha", antes: async (p) => { await tile(p, "Rosqueadeira 7").click(); } });
  await cap(browser, { ...T, nome: "31-modal-apontamento-preenchido", antes: async (p) => {
    await tile(p, "Rosqueadeira 7").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    const s = p.locator(".stx-ap-select");
    await expect(s.first().locator("option").nth(1)).toBeAttached();
    await s.nth(0).selectOption({ index: 1 }); await s.nth(1).selectOption({ index: 1 });
    const n = p.locator("input.stx-ap-input[type=number]");
    await n.nth(0).fill("2140"); await n.nth(1).fill("18");
  } });
  await cap(browser, { ...T, tema: "dark", nome: "31b-modal-apontamento-escuro", antes: async (p) => {
    await tile(p, "Rosqueadeira 7").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    await expect(p.locator(".stx-ap-select").first().locator("option").nth(1)).toBeAttached();
  } });
  await cap(browser, { ...T, nome: "32-modal-sem-producao", antes: async (p) => {
    await tile(p, "Rosqueadeira 7").click();
    await p.getByRole("button", { name: "Sem produção neste período" }).click();
    await p.locator(".stx-ap-motivo-btn").nth(1).click();
  } });
  await cap(browser, { ...T, nome: "33-modal-resumo-apontada", antes: async (p) => { await tile(p, "Embalagem 17B").click(); await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible(); } });
  await cap(browser, { ...T, nome: "34-modal-editar", antes: async (p) => { await tile(p, "Embalagem 17B").click(); await p.getByRole("button", { name: "Editar apontamento" }).click(); await p.waitForTimeout(600); } });
  await cap(browser, { ...T, nome: "35-modal-resumo-sem-producao", antes: async (p) => { await tile(p, "Montagem 20").click(); await p.waitForTimeout(1200); } });
  await cap(browser, { ...T, nome: "36-modal-escolher-lancamento", antes: async (p) => { await tile(p, "Etiquetadora 15").click(); await p.waitForTimeout(800); } });
  await cap(browser, { ...T, nome: "37-modal-abrir-ocorrencia", antes: async (p) => { await p.getByRole("button", { name: "Informar máquina parada" }).click(); await p.waitForTimeout(800); } });
  await cap(browser, { ...T, nome: "38-modal-encerrar-ocorrencia", antes: async (p) => { await tile(p, "Parafusadeira 11").getByRole("button", { name: "Parada agora" }).click(); await p.waitForTimeout(600); } });
  await cap(browser, { ...T, nome: "39-modal-outro-periodo", antes: async (p) => { await p.getByRole("button", { name: "Outro período" }).click(); } });
  await cap(browser, { ...T, nome: "40-modal-adicionar", antes: async (p) => { await p.getByRole("button", { name: "+ ADICIONAR APONTAMENTO" }).click(); } });
  await cap(browser, { ...T, nome: "41-modal-regularizacao", antes: async (p) => { await p.getByRole("button", { name: "REGULARIZAR APONTAMENTOS ANTERIORES" }).first().click(); await p.waitForTimeout(2500); } });
  await cap(browser, { ...T, w: 390, h: 844, nome: "42-modal-apontamento-390", antes: async (p) => {
    await tile(p, "Rosqueadeira 7").click();
    await p.getByRole("button", { name: "Registrar produção" }).click();
    await expect(p.locator(".stx-ap-select").first().locator("option").nth(1)).toBeAttached();
  } });
});

test("estados: retroativo, tudo fechado, vazio, carregando, erro, sem permissão, perfis", async ({ browser }) => {
  const T = { w: 1024, h: 768, tema: "light" as Tema };
  await cap(browser, { ...T, nome: "50-retroativo-0112-m1", antes: async (p) => { await irParaPeriodo(p, "M1 · 07:12–08:48"); } });
  await cap(browser, { ...T, nome: "51-tudo-fechado-3011-t1", antes: async (p) => { await irParaPeriodo(p, "T1 · 13:00–14:20", "30/11/2026"); } });
  await cap(browser, { ...T, nome: "52-vazio-sem-maquinas", semEsperar: true, antes: async (p) => {
    await p.route(/\/rest\/v1\/maquinas\?/, (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
    await abrirPainel(p);
  } });
  await cap(browser, { ...T, nome: "53-carregando", semEsperar: true, antes: async (p) => {
    await p.route(/\/rest\/v1\/apontamentos_producao\?/, () => { /* nunca responde */ });
    await p.goto("/producao-real"); await p.waitForTimeout(5000);
  } });
  await cap(browser, { ...T, nome: "54-erro", semEsperar: true, antes: async (p) => {
    await p.route(/\/rest\/v1\/apontamentos_producao\?/, (r: Route) => r.fulfill({ status: 500, contentType: "application/json", body: "{\"message\":\"erro simulado\"}" }));
    await p.goto("/producao-real"); await expect(p.locator(".stx-save-error").first()).toBeVisible({ timeout: 60_000 });
  } });
  await cap(browser, { ...T, nome: "55-sem-permissao", perfil: "sem_permissao", semEsperar: true, antes: async (p) => { await p.goto("/producao-real"); await p.waitForTimeout(6000); } });
  await cap(browser, { ...T, nome: "56-operador", perfil: "operador" });
  await cap(browser, { ...T, nome: "57-supervisao", perfil: "supervisao" });
  await cap(browser, { w: 1366, h: 900, tema: "light", nome: "60-realizados-1366-claro", rota: "realizados" });
  await cap(browser, { w: 1366, h: 900, tema: "dark", nome: "61-realizados-1366-escuro", rota: "realizados", antes: async (p) => { await p.getByRole("button", { name: "Filtros" }).click(); } });
  await cap(browser, { w: 768, h: 1024, tema: "light", nome: "62-realizados-tablet", rota: "realizados" });
  await cap(browser, { w: 390, h: 844, tema: "light", nome: "63-realizados-390", rota: "realizados" });
  await cap(browser, { w: 1366, h: 900, tema: "light", nome: "64-realizados-vazio", rota: "realizados", antes: async (p) => {
    await p.getByRole("button", { name: "Filtros" }).click();
    const d = p.getByPlaceholder("dd/mm/aaaa");
    await d.nth(0).fill("01/01/2020"); await d.nth(0).press("Escape");
    await d.nth(1).fill("01/01/2020"); await d.nth(1).press("Escape");
    await p.getByRole("button", { name: "Filtrar" }).click(); await p.waitForTimeout(1500);
  } });
});
