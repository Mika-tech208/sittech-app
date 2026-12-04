// Frente E — capturas (claro/escuro; 1920, 1366, tablet e 390). E2E_CAPTURAS=lista separada por vírgula filtra os nomes.
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, foto, filtrarDatas, type Tema } from "./comum";

type Cena = { nome: string; rota: string; pronto?: string; w: number; h: number; tema: Tema; toque?: boolean; acao?: (p: Page) => Promise<void>; inteira?: boolean };
const CENAS: Cena[] = [
  { nome: "01-realizados-1920-claro", rota: "/producao-real/apontamentos", pronto: ".stx-apr-row", w: 1920, h: 1080, tema: "light", inteira: false,
    acao: async (p) => { await filtrarDatas(p, "01/12/2026", "01/12/2026"); } },
  { nome: "02-ausencias-tablet-1024-escuro", rota: "/producao-real/ausencias", w: 1024, h: 768, tema: "dark", toque: true, inteira: false,
    acao: async (p) => { await filtrarDatas(p, "01/11/2026", "30/11/2026"); } },
  { nome: "03-ausencias-registrar-lote-768-claro", rota: "/producao-real/ausencias", w: 768, h: 1024, tema: "light", toque: true, inteira: false,
    acao: async (p) => {
      await p.getByRole("button", { name: "+ Registrar ausência" }).click();
      const m = p.locator(".stx-ap-modal-card");
      await m.locator("select").first().selectOption({ index: 2 });
      await m.locator("select").nth(1).selectOption("atestado");
      await m.getByText("Lançar vários dias de uma vez").click();
      const d = m.getByPlaceholder("dd/mm/aaaa"); await d.nth(1).fill("04/12/2026"); await d.nth(1).press("Escape");
    } },
  { nome: "04-relatorios-1366-escuro", rota: "/relatorios", pronto: ".stx-rel-tabela", w: 1366, h: 900, tema: "dark", inteira: false },
  { nome: "05-relatorios-390-claro", rota: "/relatorios", pronto: ".stx-rel-card, .stx-rel-tabela", w: 390, h: 844, tema: "light", inteira: false },
];
const filtro = (process.env.E2E_CAPTURAS || "").split(",").filter(Boolean);

for (const c of CENAS.filter((x) => !filtro.length || filtro.some((f) => x.nome.includes(f)))) {
  test(c.nome, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: c.w, h: c.h, tema: c.tema, toque: c.toque });
    await abrir(page, c.rota, c.pronto);
    await page.waitForTimeout(1200);
    if (c.acao) await c.acao(page);
    await page.waitForTimeout(800);
    await foto(page, c.nome, { inteira: c.inteira });
    await ctx.close();
  });
}
