// CÓPIA (D3, Fase 10) do harness da Fase 6 (feat-apontamento 2de3b3a), portas/banco do bloco D3.
// Utilitários dos testes do Apontamento (Fase 6). Ambiente: Next 3101, gateway 54323, PostgREST 54333, banco sittech_f10_aud_e2e.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const ROTULO = process.env.E2E_ROTULO || "depois"; // antes (988cc99) | depois (redesign)
export const PASTA_RETRATOS = path.join(__dirname, "retratos");
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/sittech-app/.worktrees/d3-auditoria/e2e-d3-apontamento/resultados/imagens";
export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3101";
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54323";
const AQUI_WSL = "/mnt/c/dev/sittech-app/.worktrees/d3-auditoria/e2e-d3-apontamento";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30, São Paulo) — o mesmo das Fases 0–5. Período atual da tela = 01/12 M2 (a RPC resolve 10:30 como M2). */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "supervisao", email: "usuario1@e2e.invalid" }, // apontamento + realizados + ocorrências (+ ausências)
  { id: "supervisao_fech", email: "usuario2@e2e.invalid" }, // apontamento + realizados + ocorrências + escala_fechamento (sem histórico)
  { id: "operador", email: "operador-integ@e2e.invalid" }, // apontamento + histórico
  { id: "sem_permissao", email: "semperm@e2e.invalid" },
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];
export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

// ---------------- banco ----------------
const wsl = (args: string[]) => execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", ...args], { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
/** Recria sittech_f10_aud_e2e com n máquinas ativas (22 | 30 | 50) e espera o PostgREST responder. */
export async function recriarBanco(n: 22 | 30 | 50) {
  wsl(["bash", `${AQUI_WSL}/ambiente.sh`, "banco", String(n)]);
  for (let i = 0; i < 40; i++) {
    const s = await fetch(`${GATEWAY}/__saude`).then((r) => r.json()).catch(() => null);
    if (s?.postgrest === 200) { await new Promise((r) => setTimeout(r, 1500)); return; }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("PostgREST não voltou");
}
export function sql(q: string): string {
  return wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_f10_aud_e2e", "-v", "ON_ERROR_STOP=1", "-c", q]).trim();
}
export function sqlArquivo(arq: string, vars: Record<string, string> = {}): string {
  const v = Object.entries(vars).flatMap(([k, val]) => ["-v", `${k}=${val}`]);
  return wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_f10_aud_e2e", "-v", "ON_ERROR_STOP=1", ...v, "-f", arq]).trim();
}
export const agoraBanco = () => sql("select to_char(clock_timestamp(), 'YYYY-MM-DD\"T\"HH24:MI:SS.USOF')");
export function retratoBanco(t0: string): unknown {
  const saida = sqlArquivo(`${AQUI_WSL}/dump-gravacoes.sql`, { t0 });
  const linha = saida.split(/\r?\n/).filter((l) => l.startsWith("{")).pop();
  return JSON.parse(linha!);
}
/** Liga as flags do fechamento físico SÓ no banco local (mesmos arquivos da Fase 1, trava de nome trocada) e as restaura. */
export function flags(acao: "ligar" | "restaurar") {
  const orig = fs.readFileSync(path.join(FASE0, "e2e", "motores", `flags-${acao}.sql`), "utf8").split("'sittech_e2e'").join("'sittech_f10_aud_e2e'");
  const dest = path.join(__dirname, "resultados", `flags-${acao}.sql`);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, orig);
  sqlArquivo(`${AQUI_WSL}/resultados/flags-${acao}.sql`);
}

// ---------------- navegador ----------------
const EXTERNO = /^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/;
export const test = base.extend<{ externos: string[] }>({
  externos: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos }, usar) => {
    await page.route(EXTERNO, (r) => { externos.push(r.request().url()); return r.abort(); });
    await page.clock.setFixedTime(AGORA_E2E);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };

export type Tema = "light" | "dark";
export async function novaPagina(browser: Browser, perfil: PerfilId, opts: { w?: number; h?: number; tema?: Tema; toque?: boolean } = {}) {
  const w = opts.w ?? 1440, h = opts.h ?? 900;
  const ctx = await browser.newContext({
    storageState: estadoDe(perfil), baseURL: BASE, viewport: { width: w, height: h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: opts.toque ?? w < 1100, isMobile: false,
  });
  await ctx.addInitScript(([tema]) => { try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [opts.tema ?? "dark"] as const);
  const page = await ctx.newPage();
  const externos: string[] = [];
  await page.route(EXTERNO, (r) => { externos.push(r.request().url()); return r.abort(); });
  await page.clock.setFixedTime(AGORA_E2E);
  return { ctx, page, externos };
}

/** Abre o painel e espera a grade (ou o estado final) aparecer. */
export async function abrirPainel(page: Page) {
  await page.goto("/producao-real");
  await expect(page.locator(".stx-ap-period-h1, .stx-empty, .stx-content-wrapper h1").first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(700);
}
export async function abrirRealizados(page: Page) {
  await page.goto("/producao-real/apontamentos");
  await expect(page.getByRole("heading", { name: "Apontamentos realizados" })).toBeVisible({ timeout: 90_000 });
  await expect(page.locator(".stx-apr-row").first()).toBeVisible({ timeout: 60_000 });
  await page.waitForTimeout(500);
}
/** "Outro período": data dd/mm/aaaa (vazio = hoje do navegador) e rótulo da opção (ex.: "M2 · 08:48–10:24"). */
export async function irParaPeriodo(page: Page, opcao: string, dataBR?: string) {
  await page.getByRole("button", { name: "Outro período" }).click();
  if (dataBR) {
    const d = page.getByPlaceholder("dd/mm/aaaa").last();
    await d.fill(dataBR); await d.press("Escape");
  }
  await page.locator(".stx-ap-modal-card select").last().selectOption({ label: opcao });
  await page.getByRole("button", { name: "Ver este período" }).click();
  await expect(page.getByRole("button", { name: "Voltar para período atual" })).toBeVisible();
  await page.waitForTimeout(600);
}

// ---------------- retrato da tela (mesmo extrator ANTES e DEPOIS) ----------------
// Regra: o DEPOIS mantém as classes stx-ap-* da tela antiga; todo elemento acrescentado SÓ para apresentação leva
// data-pxap-extra e é removido antes da leitura (o texto que sobra tem de ser idêntico ao ANTES).
export async function retratoPainel(page: Page) {
  return page.locator(".stx-content-wrapper").evaluate((raiz0) => {
    const raiz = raiz0.cloneNode(true) as HTMLElement;
    raiz.querySelectorAll("[data-pxap-extra]").forEach((e) => e.remove());
    raiz.querySelectorAll(".pxn-topo, .pxn-lateral, .pxn-fundo, .pxn-trilha-raiz, .stx-topbar, .stx-intel-trigger").forEach((e) => e.remove());
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    const botoes = [...raiz.querySelectorAll("button")].filter((b) => !b.closest(".stx-ap-tile")).map(t).filter(Boolean);
    return {
      rotulo: t(raiz.querySelector(".stx-ap-header-label")),
      periodo: t(raiz.querySelector(".stx-ap-period-h1")),
      horario: t(raiz.querySelector(".stx-ap-period-datetime")),
      progresso: t(raiz.querySelector(".stx-ap-progress-text")),
      retroativo: t(raiz.querySelector(".stx-ap-retroativo-badge")),
      banners: [...raiz.querySelectorAll(".stx-ap-completo-banner")].map(t),
      vazios: [...raiz.querySelectorAll(".stx-empty")].map(t),
      erros: [...raiz.querySelectorAll(".stx-save-error")].map(t),
      legenda: t(raiz.querySelector(".stx-ap-legend-label")),
      contagens: [...raiz.querySelectorAll(".stx-ap-legend-item")].map(t),
      botoes,
      maquinas: [...raiz.querySelectorAll(".stx-ap-tile")].map((el) => ({
        nome: t(el.querySelector(".stx-ap-tile-nome")),
        estado: t(el.querySelector(".stx-ap-tile-pill, .stx-ap-tile-estado-inline")),
        estadoBotao: el.querySelector("button.stx-ap-tile-pill") ? "botão" : "texto",
        rodape: t(el.querySelector(".stx-ap-tile-footer")),
        parada: el.classList.contains("parada"),
        fechada: el.classList.contains("fechada"),
      })),
    };
  });
}
/** Texto e controles de um modal aberto (rótulos, opções, botões), sem elementos data-pxap-extra. */
export async function retratoModal(page: Page) {
  return page.locator(".stx-modal-backdrop").last().evaluate((raiz0) => {
    const raiz = raiz0.cloneNode(true) as HTMLElement;
    raiz.querySelectorAll("[data-pxap-extra]").forEach((e) => e.remove());
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    return {
      texto: t(raiz),
      rotulos: [...raiz.querySelectorAll("label, .stx-ap-field-label")].map(t),
      selects: [...raiz.querySelectorAll("select")].map((s) => [...s.querySelectorAll("option")].map(t)),
      inputs: [...raiz.querySelectorAll("input, textarea")].map((i) => `${i.getAttribute("type") ?? i.tagName.toLowerCase()}|${(i as HTMLInputElement).placeholder ?? ""}`),
      botoes: [...raiz.querySelectorAll("button")].map((b) => `${t(b)}${(b as HTMLButtonElement).disabled ? " [desabilitado]" : ""}`),
    };
  });
}
export async function retratoRealizados(page: Page) {
  return page.locator(".stx-content-wrapper").evaluate((raiz0) => {
    const raiz = raiz0.cloneNode(true) as HTMLElement;
    raiz.querySelectorAll("[data-pxap-extra]").forEach((e) => e.remove());
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    return {
      titulo: t(raiz.querySelector("h1")),
      ref: t(raiz.querySelector(".stx-apr-ref")),
      vazios: [...raiz.querySelectorAll(".stx-empty")].map(t),
      botoes: [...raiz.querySelectorAll("button")].filter((b) => !b.closest(".pxn-topo, .stx-topbar, .stx-intel-trigger")).map(t).filter(Boolean),
      linhas: [...raiz.querySelectorAll(".stx-apr-row")].map((r) => ({
        data: t(r.querySelector(".stx-apr-row-data")), estado: t(r.querySelector(".stx-apr-pill")),
        perf: t(r.querySelector(".stx-apr-row-right"))?.replace(t(r.querySelector(".stx-apr-pill")), "").trim(),
        detalhe: t(r.querySelector(".stx-apr-row-detalhe")),
      })),
    };
  });
}

export function gravarRetrato(nome: string, dados: unknown, rotulo = ROTULO) {
  const arq = path.join(PASTA_RETRATOS, rotulo, `${nome}.json`);
  fs.mkdirSync(path.dirname(arq), { recursive: true });
  fs.writeFileSync(arq, JSON.stringify(dados, null, 2) + "\n");
}
export function lerRetrato(nome: string, rotulo: string) {
  return JSON.parse(fs.readFileSync(path.join(PASTA_RETRATOS, rotulo, `${nome}.json`), "utf8"));
}

/** Captura (some o indicador do Next dev, que não existe em produção). */
export async function foto(page: Page, nome: string, opts: { inteira?: boolean; pasta?: string } = {}) {
  const pasta = opts.pasta ?? path.join(PASTA_IMAGENS, ROTULO);
  fs.mkdirSync(pasta, { recursive: true });
  await page.addStyleTag({ content: "nextjs-portal{display:none!important}" });
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(pasta, `${nome}.png`), fullPage: !!opts.inteira });
}
