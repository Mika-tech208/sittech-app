// Capturas ANTES × DEPOIS da Frente C (Fase 8) em C:\dev\Sittech-Fase8\C-desvios-validacao\{antes,depois}.
import path from "node:path";
import fs from "node:fs";
import type { Page } from "@playwright/test";
import { test, novaPagina, abrir, PASTA_IMAGENS, type PerfilId } from "./comum";

// Abre o 1º incidente com efeitos relacionados (mostra nota, comparação, evidências, possíveis fatores, confiança e ações).
async function abrirIncidenteComEfeitos(p: Page) {
  const itens = p.locator("[data-desvio-item], .stx-section > div > .stx-queue-item");
  const n = await itens.count();
  for (let i = 0; i < n; i++) {
    if (/\+\d+ efeito/.test(await itens.nth(i).innerText())) { await itens.nth(i).locator("button", { hasText: /Ver evidências/ }).click(); await itens.nth(i).scrollIntoViewIfNeeded(); return; }
  }
}
const detalheValidacao = async (p: Page) => { await p.locator(".stx-content-wrapper button", { hasText: /^\s*Ver detalhe\s*$/ }).first().click(); };
const recursos = async (p: Page) => { await p.locator(".stx-content-wrapper button", { hasText: /^\s*Recursos e evidências\s*$/ }).click(); };

const CAPTURAS: { arq: string; perfil: PerfilId; rota: string; w: number; h: number; tema: "light" | "dark"; passos?: (p: Page) => Promise<void>; inteira?: boolean }[] = [
  { arq: "01-desvios-fila-1920-claro.png", perfil: "admin", rota: "/producao-real/desvios", w: 1920, h: 1080, tema: "light", inteira: false },
  { arq: "02-desvios-evidencias-1366-claro.png", perfil: "admin", rota: "/producao-real/desvios", w: 1366, h: 900, tema: "light", inteira: false, passos: abrirIncidenteComEfeitos },
  { arq: "03-desvios-evidencias-tablet-768-claro.png", perfil: "admin", rota: "/producao-real/desvios", w: 768, h: 1024, tema: "light", inteira: false, passos: abrirIncidenteComEfeitos },
  { arq: "04-desvios-evidencias-1366-escuro.png", perfil: "admin", rota: "/producao-real/desvios", w: 1366, h: 900, tema: "dark", inteira: false, passos: abrirIncidenteComEfeitos },
  { arq: "05-validacao-indisponivel-detalhe-1366-claro.png", perfil: "admin", rota: "/producao-real/validacao-previsao", w: 1366, h: 900, tema: "light", passos: detalheValidacao },
  { arq: "06-validacao-recursos-1920-escuro.png", perfil: "admin", rota: "/producao-real/validacao-previsao", w: 1920, h: 1080, tema: "dark", passos: recursos },
  { arq: "07-desvios-celular-390-claro.png", perfil: "admin", rota: "/producao-real/desvios", w: 390, h: 844, tema: "light", inteira: false, passos: abrirIncidenteComEfeitos },
];

for (const c of CAPTURAS) {
  test(c.arq, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, c.perfil, { w: c.w, h: c.h, tema: c.tema });
    await abrir(page, c.rota);
    if (c.passos) await c.passos(page);
    await page.waitForTimeout(600);
    const pasta = path.join(PASTA_IMAGENS, process.env.E2E_PREFIXO === "antes" ? "antes" : "depois");
    fs.mkdirSync(pasta, { recursive: true });
    await page.screenshot({ path: path.join(pasta, c.arq), fullPage: c.inteira !== false });
    await ctx.close();
  });
}
