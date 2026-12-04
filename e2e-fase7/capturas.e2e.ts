// Frente D — capturas (claro/escuro; 1920, 1366, tablet 768×1024 e 390). E2E_CAPTURAS=lista separada por vírgula filtra os nomes.
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, foto, type Tema } from "./comum";

type Cena = { nome: string; rota: string; pronto?: string; w: number; h: number; tema: Tema; acao?: (p: Page) => Promise<void>; inteira?: boolean };
const minhaConta = async (p: Page) => { await p.locator(".pxn-usuario-btn").click(); await p.getByRole("button", { name: "Minha conta" }).click(); await expect(p.locator(".stx-modal-card")).toBeVisible(); };
const CENAS: Cena[] = [
  { nome: "01-maquinas-1920-claro", rota: "/maquinas", pronto: ".stx-entry", w: 1920, h: 1080, tema: "light", acao: async (p) => { await p.locator(".stx-entry").nth(1).click(); } },
  { nome: "02-maquinas-1366-escuro-form", rota: "/maquinas", pronto: ".stx-entry", w: 1366, h: 900, tema: "dark", acao: async (p) => { await p.getByRole("button", { name: "+ Nova máquina" }).click(); } },
  { nome: "03-funcionarios-1366-claro", rota: "/?aba=funcionarios", pronto: ".stx-func-card", w: 1366, h: 900, tema: "light" },
  { nome: "04-funcionarios-tablet-768-escuro-form", rota: "/?aba=funcionarios", pronto: ".stx-func-card", w: 768, h: 1024, tema: "dark", acao: async (p) => { await p.getByRole("button", { name: "+ Novo funcionário" }).click(); await p.getByRole("button", { name: "+ Adicionar item de custo" }).click(); } },
  { nome: "05-usuarios-1366-escuro", rota: "/?aba=usuarios", pronto: ".stx-entry", w: 1366, h: 900, tema: "dark", acao: async (p) => { await p.getByRole("button", { name: "+ Novo usuário" }).click(); }, inteira: false },
  { nome: "06-importar-1920-escuro", rota: "/?aba=importar", w: 1920, h: 1080, tema: "dark" },
  { nome: "07-dados-importados-390-claro", rota: "/?aba=prDadosImportados", w: 390, h: 844, tema: "light" },
  { nome: "08-minha-conta-1366-claro", rota: "/?aba=prDadosImportados", w: 1366, h: 900, tema: "light", acao: minhaConta },
  { nome: "09-funcionarios-modal-desativar-1366-escuro", rota: "/?aba=funcionarios", pronto: ".stx-func-card", w: 1366, h: 900, tema: "dark", acao: async (p) => { await p.getByRole("button", { name: "DESATIVAR FUNCIONÁRIO" }).first().click(); await p.waitForTimeout(1500); } },
  { nome: "10-maquinas-390-escuro", rota: "/maquinas", pronto: ".stx-entry", w: 390, h: 844, tema: "dark" },
];
const filtro = (process.env.E2E_CAPTURAS || "").split(",").filter(Boolean);

for (const c of CENAS.filter((x) => !filtro.length || filtro.some((f) => x.nome.includes(f)))) {
  test(c.nome, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, "admin", { w: c.w, h: c.h, tema: c.tema });
    await abrir(page, c.rota, c.pronto);
    if (c.acao) await c.acao(page);
    await page.waitForTimeout(600);
    await foto(page, c.nome, { inteira: c.inteira });
    await ctx.close();
  });
}
