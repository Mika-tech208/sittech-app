// Capturas estratégicas (máx. ~8) da Frente B em C:\dev\Sittech-Fase7\producao\.
import path from "node:path";
import fs from "node:fs";
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, clicar, PASTA_IMAGENS, type PerfilId } from "./comum";

const CAPTURAS: { arq: string; perfil: PerfilId; rota: string; w: number; h: number; tema: "light" | "dark"; passos?: (p: Page) => Promise<void>; inteira?: boolean }[] = [
  { arq: "01-produtividade-resumo-1920-claro.png", perfil: "admin", rota: "/producao-real/indicadores", w: 1920, h: 1080, tema: "light" },
  { arq: "02-produtividade-economia-sem-preco-1366-escuro.png", perfil: "historico", rota: "/producao-real/indicadores", w: 1366, h: 900, tema: "dark", passos: async (p) => { await clicar(p, "Economia"); } },
  { arq: "03-desvios-evidencias-1366-claro.png", perfil: "admin", rota: "/producao-real/desvios", w: 1366, h: 900, tema: "light", inteira: false, passos: async (p) => { await clicar(p, "Ver evidências", 0); } },
  { arq: "04-paradas-detalhado-1920-escuro.png", perfil: "admin", rota: "/producao-real/paradas?dataInicial=2026-09-01&dataFinal=2026-12-01", w: 1920, h: 1080, tema: "dark", passos: async (p) => { await clicar(p, "Detalhado"); } },
  { arq: "05-paradas-pareto-tablet-768-claro.png", perfil: "admin", rota: "/producao-real/paradas?dataInicial=2026-09-01&dataFinal=2026-12-01", w: 768, h: 1024, tema: "light", passos: async (p) => { await clicar(p, "Pareto"); } },
  { arq: "06-validacao-detalhe-1366-escuro.png", perfil: "admin", rota: "/producao-real/validacao-previsao", w: 1366, h: 900, tema: "dark", passos: async (p) => { await clicar(p, "Ver detalhe", 0); } },
  { arq: "07-funcionarios-lista-390-claro.png", perfil: "admin", rota: "/producao-real/funcionarios", w: 390, h: 844, tema: "light", passos: async (p) => { await clicar(p, "Lista de funcionários"); } },
  { arq: "08-produtividade-maquinas-tablet-1024-escuro.png", perfil: "admin", rota: "/producao-real/indicadores", w: 1024, h: 768, tema: "dark", passos: async (p) => { await clicar(p, "Máquinas"); await p.locator(".stx-ind-tabela-linha").first().click(); } },
];

for (const c of CAPTURAS) {
  test(c.arq, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, c.perfil, { w: c.w, h: c.h, tema: c.tema });
    await abrir(page, c.rota);
    if (c.passos) await c.passos(page);
    await page.waitForTimeout(600);
    const pasta = process.env.E2E_PREFIXO === "antes" ? path.join(PASTA_IMAGENS, "antes") : PASTA_IMAGENS;
    fs.mkdirSync(pasta, { recursive: true });
    await page.screenshot({ path: path.join(pasta, c.arq), fullPage: c.inteira !== false });
    await ctx.close();
  });
}
