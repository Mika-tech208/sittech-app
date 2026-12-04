// Toque (hasTouch), alvos mínimos (56 px operacional, 64 px crítico), teclado e estados vazio/carregando/erro.
// As medidas são gravadas em retratos/<rotulo>/alvos-*.json; a exigência ≥ 56/64 vale para o DEPOIS (o ANTES só é medido).
import { test, expect, novaPagina, abrirPainel, abrirRealizados, gravarRetrato, recriarBanco, ROTULO } from "./comum";
import type { Page, Route } from "@playwright/test";

test.describe.configure({ mode: "serial" });
const tile = (p: Page, nome: string) => p.locator(".stx-ap-tile").filter({ has: p.locator(".stx-ap-tile-nome", { hasText: new RegExp(`^${nome.replace(/[()]/g, "\\$&")}$`) }) });
const EXIGIR = ROTULO === "depois";
test.beforeAll(async () => { await recriarBanco(22); });

type Alvo = { tela: string; nome: string; w: number; h: number; minimo: number };
/** Mede todos os controles visíveis da área (sem a moldura de navegação). Crítico = 64; demais = 56. */
async function medir(p: Page, tela: string, escopo: string): Promise<Alvo[]> {
  return p.locator(escopo).last().evaluate((raiz, tela) => {
    const CRITICOS = [/^Informar máquina parada$/, /^FECHAR PERÍODO/, /^Salvar apontamento$/, /^Confirmar$/, /^Encerrar parada$/, /^Sim, excluir apontamento$/, /^Salvar/, /^Registrar produção$/, /^Sem produção neste período$/, /^Ver este período$/, /^REGULARIZAR APONTAMENTOS ANTERIORES$/];
    const els = [...raiz.querySelectorAll("button, [role=button], select, input:not([type=hidden]), textarea, a[href]")] as HTMLElement[];
    return els.filter((e) => !e.closest(".pxn-topo, .pxn-lateral, .pxn-fundo, .pxn-trilha-raiz, .stx-sidebar, .stx-topbar, .stx-intel-trigger, nextjs-portal"))
      .filter((e) => { const r = e.getBoundingClientRect(); const s = getComputedStyle(e); return r.width > 0 && r.height > 0 && s.visibility !== "hidden"; })
      .map((e) => {
        const r = e.getBoundingClientRect();
        const nome = (e.getAttribute("aria-label") || e.textContent || (e as HTMLInputElement).placeholder || e.tagName).replace(/\s+/g, " ").trim().slice(0, 60);
        const tile = e.classList.contains("stx-ap-tile");
        const numero = e.matches("input[type=number]") && !e.closest(".stx-ap-parada-form");
        const critico = tile || numero || CRITICOS.some((re) => re.test(nome)) || e.classList.contains("stx-ap-choice-btn");
        return { tela: tela as string, nome: `${e.tagName.toLowerCase()}${tile ? "[tile]" : ""} ${nome}`, w: Math.round(r.width), h: Math.round(r.height), minimo: critico ? 64 : 56 };
      });
  }, tela);
}
function conferir(alvos: Alvo[]) {
  const ruins = alvos.filter((a) => a.h < a.minimo || a.w < Math.min(a.minimo, 44));
  return ruins;
}

for (const [w, h, nome] of [[768, 1024, "tablet-768x1024"], [1024, 768, "tablet-1024x768"], [390, 844, "smartphone-390"]] as const) {
  test(`alvos de toque — ${nome}`, async ({ browser }) => {
    const { ctx, page: p } = await novaPagina(browser, "admin", { w, h, toque: true, tema: "light" });
    const todos: Alvo[] = [];
    await abrirPainel(p);
    todos.push(...await medir(p, "painel", ".stx-content-wrapper"));
    const modal = async (tela: string, abrir: () => Promise<void>) => {
      await abrirPainel(p); await abrir(); await p.waitForTimeout(700);
      todos.push(...await medir(p, tela, ".stx-modal-backdrop"));
    };
    await modal("escolha", async () => { await tile(p, "Rosqueadeira 7").tap(); });
    await modal("apontamento", async () => {
      await tile(p, "Rosqueadeira 7").tap(); await p.getByRole("button", { name: "Registrar produção" }).tap();
      await expect(p.locator(".stx-ap-select").first().locator("option").nth(1)).toBeAttached();
      await p.getByRole("button", { name: "+ Adicionar parada" }).tap();
    });
    await modal("sem-producao", async () => { await tile(p, "Rosqueadeira 7").tap(); await p.getByRole("button", { name: "Sem produção neste período" }).tap(); });
    await modal("resumo", async () => { await tile(p, "Embalagem 17B").tap(); await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible(); });
    await modal("editar", async () => { await tile(p, "Embalagem 17B").tap(); await p.getByRole("button", { name: "Editar apontamento" }).tap(); });
    await modal("confirmar-exclusao", async () => { await tile(p, "Embalagem 17B").tap(); await p.getByRole("button", { name: "Excluir apontamento" }).tap(); });
    await modal("escolher-lancamento", async () => { await tile(p, "Etiquetadora 15").tap(); });
    await modal("abrir-ocorrencia", async () => { await p.getByRole("button", { name: "Informar máquina parada" }).tap(); });
    await modal("encerrar-ocorrencia", async () => { await tile(p, "Parafusadeira 11").getByRole("button", { name: "Parada agora" }).tap(); });
    await modal("outro-periodo", async () => { await p.getByRole("button", { name: "Outro período" }).tap(); });
    await modal("adicionar", async () => { await p.getByRole("button", { name: "+ ADICIONAR APONTAMENTO" }).tap(); });
    await abrirRealizados(p);
    await p.getByRole("button", { name: "Filtros" }).tap();
    todos.push(...await medir(p, "realizados", ".stx-content-wrapper"));
    gravarRetrato(`alvos-${nome}`, todos);
    const ruins = conferir(todos);
    gravarRetrato(`alvos-${nome}-abaixo`, ruins);
    if (EXIGIR) expect(ruins, "alvos abaixo do mínimo").toEqual([]);
    await ctx.close();
  });
}

test("toque abre o fluxo e o teclado navega (Tab/Enter/Espaço) com foco visível", async ({ browser }) => {
  const { ctx, page: p } = await novaPagina(browser, "admin", { w: 1024, h: 768, toque: true, tema: "light" });
  await abrirPainel(p);
  await tile(p, "Rosqueadeira 7").tap();
  await expect(p.getByText("O que aconteceu neste período?")).toBeVisible();
  await p.getByRole("button", { name: "Cancelar" }).tap();
  // teclado: foca o cartão e abre com Enter, depois Espaço no "Registrar produção"
  await tile(p, "Rosqueadeira 7").focus();
  await p.keyboard.press("Tab"); await p.keyboard.press("Shift+Tab");
  const outline = await tile(p, "Rosqueadeira 7").evaluate((e) => getComputedStyle(e).outlineStyle + " " + getComputedStyle(e).outlineWidth);
  gravarRetrato("teclado-foco-cartao", { outline });
  if (EXIGIR) expect(outline).not.toMatch(/^none/);
  await p.keyboard.press("Enter");
  await expect(p.getByText("O que aconteceu neste período?")).toBeVisible();
  const reg = p.getByRole("button", { name: "Registrar produção" });
  await reg.focus(); await p.keyboard.press("Space");
  await expect(p.locator(".stx-ap-select").first()).toBeVisible();
  await ctx.close();
});

test("estados: vazio, carregando e erro (rede simulada, banco intacto)", async ({ browser }) => {
  const { ctx, page: p } = await novaPagina(browser, "admin", { w: 1024, h: 768, tema: "light" });
  await p.route(/\/rest\/v1\/maquinas\?/, (r: Route) => r.fulfill({ status: 200, contentType: "application/json", body: "[]" }));
  await abrirPainel(p);
  await expect(p.locator(".stx-empty").first()).toHaveText("Nenhuma máquina ativa cadastrada.");
  await ctx.close();
  const b = await novaPagina(browser, "admin", { w: 1024, h: 768, tema: "light" });
  await b.page.route(/\/rest\/v1\/apontamentos_producao\?/, (r: Route) => r.fulfill({ status: 500, contentType: "application/json", body: "{\"message\":\"erro simulado\"}" }));
  await b.page.goto("/producao-real");
  await expect(b.page.locator(".stx-save-error").first()).toHaveText("Não foi possível carregar os apontamentos ou ocorrências deste período.");
  await b.ctx.close();
  const c = await novaPagina(browser, "admin", { w: 1024, h: 768, tema: "light" });
  await c.page.route(/\/rest\/v1\/apontamentos_producao\?/, () => { /* sem resposta */ });
  await c.page.goto("/producao-real");
  await c.page.waitForTimeout(4000);
  await expect(c.page.locator(".stx-ap-tile")).toHaveCount(0);
  await c.ctx.close();
});
