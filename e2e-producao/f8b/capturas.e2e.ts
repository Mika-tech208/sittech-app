// Capturas da Fase 8 / Frente B (Produtividade) em C:\dev\Sittech-Fase8\B-produtividade\ — antes/ e depois/, mesmos dados e relógio.
import path from "node:path";
import fs from "node:fs";
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, clicar, PASTA_IMAGENS, PREFIXO, type PerfilId } from "./comum";

const R = "/producao-real/indicadores";
const CAPTURAS: { arq: string; perfil: PerfilId; w: number; h: number; tema: "light" | "dark"; passos?: (p: Page) => Promise<void>; inteira?: boolean }[] = [
  { arq: "01-resumo-1920-claro-admin.png", perfil: "admin", w: 1920, h: 1080, tema: "light" },
  { arq: "02-resumo-1366-claro-admin.png", perfil: "admin", w: 1366, h: 768, tema: "light" },
  { arq: "03-resumo-tablet-768-claro-admin.png", perfil: "admin", w: 768, h: 1024, tema: "light" },
  { arq: "04-resumo-celular-390-claro-admin.png", perfil: "admin", w: 390, h: 844, tema: "light" },
  { arq: "05-resumo-1920-escuro-admin.png", perfil: "admin", w: 1920, h: 1080, tema: "dark" },
  { arq: "06-resumo-1366-claro-perfil-sem-financeiro.png", perfil: "historico", w: 1366, h: 768, tema: "light" },
  { arq: "07-acesso-restrito-1366-claro-operador.png", perfil: "operador", w: 1366, h: 768, tema: "light" },
  { arq: "08-maquinas-1920-escuro-admin.png", perfil: "admin", w: 1920, h: 1080, tema: "dark", passos: async (p) => { await clicar(p, "Máquinas"); } },
];

for (const c of CAPTURAS) {
  test(c.arq, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, c.perfil, { w: c.w, h: c.h, tema: c.tema });
    await abrir(page, R);
    if (c.passos) await c.passos(page);
    await page.waitForTimeout(800);
    const pasta = path.join(PASTA_IMAGENS, PREFIXO === "antes" ? "antes" : "depois");
    fs.mkdirSync(pasta, { recursive: true });
    await page.screenshot({ path: path.join(pasta, c.arq), fullPage: c.inteira !== false });
    await ctx.close();
  });
}
