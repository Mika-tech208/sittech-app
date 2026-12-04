// Roteiro extenso recolhível (pedido aprovado em 04/12/2026; proposta "roteiro compacto" da Fase 5b).
// > 4 etapas: abre com 3 + "Mostrar mais N etapas" (diz quais e quantas máquinas); "Mostrar menos" volta. Nada sai da lista:
// conteúdo idêntico à régua da integração com o roteiro fechado E aberto; aria-expanded/aria-controls; mouse, teclado e toque
// (alvo ≥ 44 px); Ctrl+F (hidden="until-found" → beforematch) abre. Só leitura: nada é gravado.
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page } from "@playwright/test";
import { test, expect, abrirProdutos, estadoDe, extrairDepois, AGORA_E2E, PASTA_REF, type PerfilId } from "./comum";

test.describe.configure({ mode: "default" });

const MUITAS = "Sintético — Muitas etapas e máquinas";
const RESUMO = "Rosquear + Parafusar, Etiquetar, Embalar, Solda e Torno CNC · 5 máquinas";
const ref = (arq: string) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, arq), "utf8"));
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

/** Etapas realmente visíveis (com caixa) da linha: nome da operação de cada uma. */
const etapasVisiveis = (l: ReturnType<typeof linha>) => l.getByTestId("etapa").evaluateAll((ets) =>
  ets.filter((e) => (e as HTMLElement).getBoundingClientRect().height > 0 && !e.hasAttribute("hidden")).map((e) => e.querySelector('[data-testid="etapa-operacao"]')!.textContent));
/** Todas as metas M1–T3 visíveis na linha (valor com caixa na tela). */
const metasVisiveis = (l: ReturnType<typeof linha>) => l.getByTestId("etapa-meta-valor").evaluateAll((ms) => ms.filter((m) => (m as HTMLElement).getBoundingClientRect().height > 0).length);
const SEM_ESTOURO = async (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

test("conteúdo: lista idêntica à régua da integração com o roteiro fechado e com todos abertos (admin, privado e só Produtos)", async ({ browser }) => {
  for (const [perfil, arq, privado] of [["admin", "lista-admin.json", false], ["admin", "lista-admin-privado.json", true], ["produtos", "lista-produtos.json", false]] as const) {
    const { ctx, page } = await abrir(browser, { w: 1440, h: 900, perfil });
    if (privado) await page.getByRole("button", { name: "Ocultar valores" }).click();
    const esperado = ref(arq);
    const lista = Array.isArray(esperado) ? esperado : esperado.lista;
    // ordem dos produtos, nomes, referências, fluxo com TODAS as etapas/máquinas/metas, valores e tons — com o roteiro FECHADO
    expect(await extrairDepois(page), `${arq} fechado`).toEqual(lista);
    // e depois de abrir todos os roteiros
    const botoes = page.getByTestId("roteiro-expandir");
    const n = await botoes.count();
    expect(n, "há roteiro extenso na lista").toBeGreaterThan(0);
    for (let i = 0; i < n; i++) await botoes.nth(i).click();
    expect(await extrairDepois(page), `${arq} aberto`).toEqual(lista);
    // aberto = todas as etapas e as 6 metas de cada uma visíveis na própria lista (sem entrar no formulário)
    const l = linha(page, MUITAS);
    expect(await etapasVisiveis(l)).toHaveLength(8);
    expect(await metasVisiveis(l)).toBe(8 * 6);
    await expect(page.getByRole("region", { name: "Editar produto" })).toHaveCount(0);
    await ctx.close();
  }
});

test("fechado: 3 etapas visíveis; o botão diz quantas e quais (com nº de máquinas), com aria-expanded/aria-controls; ≤ 4 etapas não compacta", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1920, h: 1080 });
  const l = linha(page, MUITAS);
  expect(await etapasVisiveis(l)).toEqual(["Rosquear", "Parafusar", "Montar Presilha"]);
  const bt = l.getByTestId("roteiro-expandir");
  await expect(bt).toHaveAccessibleName(new RegExp(String.raw`^Mostrar mais 5 etapas\s*:\s*` + RESUMO.replace(/[+.]/g, (c) => "\\" + c) + "$"));
  await expect(bt).toHaveAttribute("aria-expanded", "false");
  const idLista = await bt.getAttribute("aria-controls");
  const lista = l.getByRole("list", { name: `Etapas de ${MUITAS}` });
  await expect(lista).toHaveAttribute("id", idLista!);
  // recolhidas continuam no DOM; onde há suporte, hidden="until-found" (o Ctrl+F do navegador acha)
  expect(await l.getByTestId("etapa").evaluateAll((ets) => ets.map((e) => e.getAttribute("hidden")))).toEqual([null, null, null, "until-found", "until-found", "until-found", "until-found", "until-found"]);
  // o resumo acessível do fluxo continua completo (leitor de tela)
  await expect(l.getByTestId("fluxo-texto")).toContainText("Torno CNC (M1:300 M2:300 M3:300 T1:300 T2:300 T3:300)");
  // produtos com até 4 etapas não ganham botão (só 1 produto da lista tem > 4)
  await expect(page.getByTestId("roteiro-expandir")).toHaveCount(1);
  await ctx.close();
});

test("mouse (1920 e 1366, claro e escuro): Mostrar mais abre as 8 etapas com as metas; Mostrar menos volta a 3; a linha fechada é mais baixa", async ({ browser }) => {
  for (const [w, h, tema] of [[1920, 1080, "light"], [1366, 768, "dark"]] as const) {
    const { ctx, page } = await abrir(browser, { w, h, tema });
    const l = linha(page, MUITAS);
    const fechado = (await l.boundingBox())!.height;
    await l.getByRole("button", { name: /^Mostrar mais 5 etapas/ }).click();
    const menos = l.getByRole("button", { name: "Mostrar menos" });
    await expect(menos).toHaveAttribute("aria-expanded", "true");
    expect(await etapasVisiveis(l)).toHaveLength(8);
    expect(await metasVisiveis(l)).toBe(48);
    await expect(l.getByTestId("etapa").nth(7)).toContainText("Torno CNC");
    const aberto = (await l.boundingBox())!.height;
    expect(aberto, `${w}: aberto ${aberto} > fechado ${fechado}`).toBeGreaterThan(fechado + 60);
    test.info().annotations.push({ type: `altura ${w}`, description: `fechado ${Math.round(fechado)} px · aberto ${Math.round(aberto)} px` });
    await menos.click();
    await expect(l.getByTestId("roteiro-expandir")).toHaveAttribute("aria-expanded", "false");
    expect(await etapasVisiveis(l)).toHaveLength(3);
    expect(await SEM_ESTOURO(page)).toBe(true);
    await ctx.close();
  }
});

test("teclado: Tab chega ao botão com foco visível; Enter abre, Espaço fecha; o foco fica no botão", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1366, h: 900 });
  const l = linha(page, MUITAS);
  const bt = l.getByTestId("roteiro-expandir");
  // ponto de partida da navegação: o nome do produto (o próximo elemento focável da linha é o botão do roteiro)
  await l.getByRole("heading", { name: MUITAS }).click();
  for (let i = 0; i < 12 && !(await bt.evaluate((b) => b === document.activeElement)); i++) await page.keyboard.press("Tab");
  await expect(bt).toBeFocused();
  const contorno = await bt.evaluate((b) => getComputedStyle(b).outlineStyle);
  expect(contorno, "foco visível").not.toBe("none");
  await page.keyboard.press("Enter");
  await expect(bt).toHaveAttribute("aria-expanded", "true");
  await expect(bt).toHaveText("Mostrar menos");
  await expect(bt).toBeFocused();
  expect(await etapasVisiveis(l)).toHaveLength(8);
  await page.keyboard.press("Space");
  await expect(bt).toHaveAttribute("aria-expanded", "false");
  await expect(bt).toBeFocused();
  expect(await etapasVisiveis(l)).toHaveLength(3);
  await ctx.close();
});

test("toque (390 e 768): alvo ≥ 44 × 44 px; toque abre e fecha; sem rolagem lateral", async ({ browser }) => {
  for (const [w, h] of [[390, 844], [768, 1024]] as const) {
    const { ctx, page } = await abrir(browser, { w, h, toque: true });
    const l = linha(page, MUITAS);
    const bt = l.getByTestId("roteiro-expandir");
    await bt.scrollIntoViewIfNeeded();
    const caixa = (await bt.boundingBox())!;
    expect(caixa.height, `altura em ${w}`).toBeGreaterThanOrEqual(44);
    expect(caixa.width, `largura em ${w}`).toBeGreaterThanOrEqual(44);
    await bt.tap();
    await expect(bt).toHaveAttribute("aria-expanded", "true");
    expect(await etapasVisiveis(l)).toHaveLength(8);
    expect(await metasVisiveis(l)).toBe(48);
    expect(await SEM_ESTOURO(page), `aberto sem rolagem lateral em ${w}`).toBe(true);
    await bt.tap();
    await expect(bt).toHaveAttribute("aria-expanded", "false");
    expect(await SEM_ESTOURO(page), `fechado sem rolagem lateral em ${w}`).toBe(true);
    await ctx.close();
  }
});

test("Ctrl+F: o evento beforematch numa etapa recolhida (o que o navegador dispara ao achá-la) abre o roteiro", async ({ browser }) => {
  const { ctx, page } = await abrir(browser, { w: 1366, h: 900 });
  const l = linha(page, MUITAS);
  await l.getByTestId("etapa").nth(7).evaluate((e) => e.dispatchEvent(new Event("beforematch", { bubbles: true })));
  await expect(l.getByTestId("roteiro-expandir")).toHaveAttribute("aria-expanded", "true");
  expect(await etapasVisiveis(l)).toHaveLength(8);
  await ctx.close();
});
