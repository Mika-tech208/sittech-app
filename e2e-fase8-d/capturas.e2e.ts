// Fase 8 / Frente D — capturas ANTES/DEPOIS (mesmos dados, relógio e resolução). E2E_CAPTURAS=lista separada por vírgula filtra.
// Saída: E2E_PASTA_IMAGENS/<rotulo>/<nome>.png (padrão C:/dev/Sittech-Fase8/D-maquinas-usuarios-relatorios/tmp/<rotulo>).
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, foto, recriarBanco, type Tema } from "./comum";

// banco recriado: ANTES e DEPOIS fotografam exatamente os mesmos dados (semente), independentemente da ordem das execuções
test.beforeAll(async () => { await recriarBanco(); });

type Cena = { nome: string; rota: string; pronto?: string; w: number; h: number; tema: Tema; toque?: boolean; acao?: (p: Page) => Promise<void>; inteira?: boolean };
const editarOperadorA = async (p: Page) => {
  await p.locator(".stx-entry").filter({ hasText: "usuario2@e2e.invalid" }).first().locator('button[title="Editar"]').click();
  await p.waitForTimeout(900);
  await p.locator(".stx-permissoes-grupos").scrollIntoViewIfNeeded();
  await p.locator(".stx-form-grid").evaluate((e) => e.scrollIntoView({ block: "start" }));
  await p.mouse.move(1, 1); // tira o ponteiro de cima das caixas (sem realce de hover na foto)
};
const CENAS: Cena[] = [
  { nome: "01-maquinas-1920-claro", rota: "/maquinas", pronto: ".stx-entry", w: 1920, h: 1080, tema: "light", acao: async (p) => { await p.locator(".stx-entry").nth(1).click(); } },
  { nome: "02-maquinas-tablet-768-escuro", rota: "/maquinas", pronto: ".stx-entry", w: 768, h: 1024, tema: "dark", toque: true },
  { nome: "03-usuarios-permissoes-1920-claro", rota: "/?aba=usuarios", pronto: ".stx-entry", w: 1920, h: 1080, tema: "light", acao: editarOperadorA },
  { nome: "04-usuarios-permissoes-1366-escuro", rota: "/?aba=usuarios", pronto: ".stx-entry", w: 1366, h: 900, tema: "dark", acao: editarOperadorA },
  { nome: "05-relatorios-1366-claro", rota: "/relatorios", pronto: ".stx-rel-tabela", w: 1366, h: 900, tema: "light" },
  { nome: "06-relatorios-1920-escuro-versoes", rota: "/relatorios", pronto: ".stx-rel-tabela", w: 1920, h: 1080, tema: "dark", acao: async (p) => { const v = p.locator(".stx-rel-tabela").getByRole("button", { name: /^Versões \(/ }); if (await v.count()) { await v.first().click(); await p.waitForTimeout(1500); } } },
  { nome: "07-relatorios-tablet-768-claro", rota: "/relatorios", pronto: ".stx-rel-secao", w: 768, h: 1024, tema: "light", toque: true, acao: async (p) => { await p.locator(".stx-rel-tabela tbody tr, .stx-rel-card").filter({ visible: true }).first().waitFor(); } },
  { nome: "08-usuarios-permissoes-390-claro", rota: "/?aba=usuarios", pronto: ".stx-entry", w: 390, h: 844, tema: "light", toque: true, acao: editarOperadorA },
];
const filtro = (process.env.E2E_CAPTURAS || "").split(",").filter(Boolean);

for (const c of CENAS.filter((x) => !filtro.length || filtro.some((f) => x.nome.includes(f)))) {
  test(c.nome, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: c.w, h: c.h, tema: c.tema, toque: c.toque ?? false });
    await abrir(page, c.rota, c.pronto);
    if (c.acao) await c.acao(page);
    await page.waitForTimeout(800);
    await foto(page, c.nome, { inteira: c.inteira });
    await ctx.close();
  });
}
