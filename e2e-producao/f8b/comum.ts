// Utilitários dos testes da Fase 8 / Frente B (Produtividade). Cópia adaptada de e2e-producao/comum.ts (Fase 7).
import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = path.join(__dirname, "referencia");
export const PASTA_RESULT = path.join(__dirname, "resultados");
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/Sittech-Fase8/B-produtividade";
export const PREFIXO = process.env.E2E_PREFIXO || "depois"; // antes (988cc99) | depois (redesign)
export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3100";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das Fases 0–6. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "historico", email: "operador-integ@e2e.invalid" }, // Histórico (+ Apontamento), SEM Financeiro e sem preço
  { id: "histprev", email: "histprev@e2e.invalid" }, // sintético: Histórico + Previsão (vê preço, sem Financeiro)
  { id: "operador", email: "usuario1@e2e.invalid" }, // operador sem Histórico
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];
export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

const EXTERNO = /^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/;

export const test = base;
export { expect };

export async function novaPagina(browser: Browser, perfil: PerfilId, opts: { w?: number; h?: number; tema?: "light" | "dark"; toque?: boolean } = {}) {
  const w = opts.w ?? 1440, h = opts.h ?? 900;
  const ctx = await browser.newContext({
    storageState: estadoDe(perfil), baseURL: BASE, viewport: { width: w, height: h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: opts.toque ?? w < 1024, isMobile: false,
  });
  await ctx.addInitScript(([tema]) => { try { if (tema) localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [opts.tema ?? ""] as const);
  const page = await ctx.newPage();
  const externos: string[] = [];
  // Fase 8: carga de rede para o gateway local (REST/RPC): método + caminho + parâmetros ordenados + corpo. Sem cabeçalhos (tokens).
  const rede: string[] = [];
  page.on("request", (r) => {
    const u = new URL(r.url());
    if (!/^(127\.0\.0\.1|localhost)$/.test(u.hostname) || u.port !== new URL(process.env.E2E_GATEWAY || "http://127.0.0.1:54321").port /* Fase 9: porta do bloco por variável */ || !u.pathname.startsWith("/rest/v1/")) return;
    const q = [...u.searchParams.entries()].map(([k, v]) => `${k}=${v}`).sort().join("&");
    rede.push(`${r.method()} ${u.pathname}${q ? "?" + q : ""}${r.postData() ? " " + r.postData() : ""}`);
  });
  await page.route(EXTERNO, (r) => { externos.push(r.request().url()); return r.abort(); });
  await page.clock.setFixedTime(AGORA_E2E);
  return { ctx, page, externos, rede };
}

/** Abre a rota e espera o fim do carregamento (conteúdo, acesso negado). */
export async function abrir(page: Page, rota: string) {
  await page.goto(rota);
  await expect(page.locator(".stx-content-wrapper h1, .stx-content-wrapper").first()).toBeVisible({ timeout: 120_000 });
  await expect(page.locator(".stx-content-wrapper h1").or(page.getByText("Acesso restrito")).first()).toBeVisible({ timeout: 120_000 });
  await esperarCarregar(page);
}
export async function esperarCarregar(page: Page) {
  await expect(page.locator(".stx-content-wrapper").getByText("Carregando…", { exact: true })).toHaveCount(0, { timeout: 180_000 });
  await page.waitForTimeout(700);
}

export interface EstadoTela {
  textos: string[];
  botoes: { texto: string; desabilitado: boolean; ativo: boolean }[];
  selects: { rotulo: string; valor: string; opcoes: string[] }[];
  temRS00: boolean;
  qtdRS: number;
  url: string;
}

/**
 * Estado normalizado da área de conteúdo (mesmo extrator antes e depois):
 * - textos: cada elemento com texto PRÓPRIO (nós de texto diretos), na ordem do documento — invariante a wrappers;
 * - remove barra superior global, marcas decorativas (aria-hidden), texto só de leitor de tela e o SVG dos gráficos
 *   (o tamanho do gráfico muda os ticks dos eixos; os dados dos gráficos são as mesmas props, conferidas nas tabelas/tooltips).
 * - textContent (não innerText): caixa-alta por CSS não altera o texto.
 */
export async function extrair(page: Page): Promise<EstadoTela> {
  const e = await page.locator(".stx-content-wrapper").first().evaluate((raiz) => {
    const c = raiz.cloneNode(true) as Element;
    c.querySelectorAll(".pxn-trilha-raiz, [aria-hidden=\"true\"], .px-sr-only, svg, .recharts-wrapper, .recharts-legend-wrapper, .recharts-tooltip-wrapper").forEach((x) => x.remove());
    const norm = (s: string) => s.replace(/\s+/g, " ").trim();
    const textos: string[] = [];
    c.querySelectorAll("*").forEach((el) => {
      if (el.tagName === "OPTION" || el.tagName === "SELECT" || el.tagName === "STYLE" || el.tagName === "SCRIPT") return;
      let s = "";
      el.childNodes.forEach((n) => { if (n.nodeType === 3) s += n.textContent; });
      s = norm(s);
      if (s) textos.push(s);
    });
    const botoes = [...raiz.querySelectorAll("button")].filter((b) => !b.closest(".pxn-trilha-raiz")).map((b) => {
      const k = b.cloneNode(true) as Element;
      k.querySelectorAll("[aria-hidden=\"true\"], svg").forEach((x) => x.remove());
      return { texto: norm(k.textContent ?? ""), desabilitado: (b as HTMLButtonElement).disabled, ativo: b.classList.contains("active") || b.getAttribute("aria-pressed") === "true" || b.getAttribute("aria-selected") === "true" };
    });
    const selects = [...raiz.querySelectorAll("select")].map((s) => {
      const lab = s.parentElement?.querySelector("label");
      return { rotulo: norm(lab?.textContent ?? ""), valor: (s as HTMLSelectElement).value ? (s as HTMLSelectElement).selectedOptions[0]?.textContent ?? "" : "", opcoes: [...(s as HTMLSelectElement).options].map((o) => norm(o.textContent ?? "")) };
    });
    const tudo = norm(c.textContent ?? "");
    return { textos, botoes, selects, temRS00: /R\$\s?0,00/.test(tudo), qtdRS: (tudo.match(/R\$/g) || []).length };
  });
  return { ...e, url: new URL(page.url()).pathname + new URL(page.url()).search };
}

/** Clica num botão de aba/ação pelo texto exato (dentro do conteúdo). */
export async function clicar(page: Page, texto: string, n = 0) {
  await page.locator(".stx-content-wrapper button", { hasText: new RegExp(`^\\s*${texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`) }).nth(n).click();
  await page.waitForTimeout(400);
}

/** Escolhe uma opção num select identificado pelo rótulo (label irmão). */
export async function escolher(page: Page, rotulo: string, opcaoIndex: number) {
  const sel = page.locator(".stx-content-wrapper label", { hasText: new RegExp(`^${rotulo}$`) }).locator("xpath=following-sibling::select").first();
  const valor = await sel.evaluate((s, i) => (s as HTMLSelectElement).options[i as number]?.value ?? "", opcaoIndex);
  await sel.selectOption(valor);
  await page.waitForTimeout(300);
}

export function gravarJson(arq: string, dados: unknown) {
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  fs.writeFileSync(arq, JSON.stringify(dados, null, 2), "utf8");
}
