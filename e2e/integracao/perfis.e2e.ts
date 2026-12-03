// Integração Precision UI × main (03/12): texto das telas redesenhadas por PERFIL, gravado igual contra a main atual
// (sem redesign) e contra a integração. Uso: ver INTEGRACAO-MAIN.md. Só ambiente LOCAL (E2E_BASE/E2E_GATEWAY).
import fs from "node:fs";
import path from "node:path";
import { test, expect, type Page } from "@playwright/test";

const SAIDA = process.env.E2E_SAIDA_PERFIS!; // pasta de saída (um JSON por perfil × rota)
const ROTULO = process.env.E2E_ROTULO!; // "mainref" | "integ"
const SENHA = fs.readFileSync(path.join(__dirname, "..", ".env.e2e.local"), "utf8").split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="))!.slice(16);
const AGORA = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "financeiro", email: "financeiro-integ@e2e.invalid" },
  { id: "so-produtos", email: "produtos-integ@e2e.invalid" },
  { id: "so-capacidade", email: "capacidade-integ@e2e.invalid" },
  { id: "so-previsao", email: "previsao-integ@e2e.invalid" },
  { id: "operador", email: "operador-integ@e2e.invalid" },
];
export const ROTAS = ["/?aba=inicio", "/produtos", "/previsao", "/capacidade", "/producao-real/visao-geral"];

async function assentar(p: Page) {
  await p.waitForLoadState("domcontentloaded");
  for (let i = 0; i < 60; i++) {
    const carregando = await p.getByText(/^Carregando/).count();
    if (!carregando) break;
    await p.waitForTimeout(500);
  }
  await p.waitForTimeout(4000); // hooks assíncronos (apontado real, histórico)
}

test.describe.configure({ mode: "serial" });
for (const perfil of PERFIS) {
  test(`perfil ${perfil.id}`, async ({ browser }) => {
    test.setTimeout(300_000);
    fs.mkdirSync(SAIDA, { recursive: true });
    const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block" });
    const p = await ctx.newPage();
    const externos: string[] = [];
    await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
    await p.clock.setFixedTime(AGORA);
    await p.goto("/produtos");
    await p.getByPlaceholder("seu@email.com").fill(perfil.email);
    await p.getByPlaceholder("senha").fill(SENHA);
    await p.getByRole("button", { name: "Entrar" }).click();
    await p.getByPlaceholder("senha").waitFor({ state: "detached", timeout: 60_000 });
    for (const rota of ROTAS) {
      await p.goto(rota);
      await assentar(p);
      const texto = await p.locator("body").innerText();
      const nome = `${perfil.id}__${rota.replace(/[^a-z0-9]+/gi, "_").replace(/^_|_$/g, "") || "raiz"}.json`;
      fs.writeFileSync(path.join(SAIDA, nome), JSON.stringify({ rotulo: ROTULO, perfil: perfil.id, rota, url: p.url(), texto }, null, 2));
    }
    await ctx.close();
    expect(externos).toEqual([]);
  });
}
