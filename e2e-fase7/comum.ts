// Utilitários dos testes da Fase 7 (Frentes D/E). Ambiente: Next 3103, gateway 54322, PostgREST 54332.
// Banco: E2E_DB (sittech_e2e_fase7cad na Frente D, sittech_e2e_fase7op na Frente E). Relógio do navegador fixo.
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const ROTULO = process.env.E2E_ROTULO || "depois";
export const PASTA_RETRATOS = path.join(__dirname, "retratos");
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/Sittech-Fase7/tmp";
export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3103";
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54322";
export const DB = process.env.E2E_DB || "sittech_e2e_fase7op";
const AQUI_WSL = "/mnt/" + __dirname.replace(/\\/g, "/").replace(/^([A-Za-z]):/, (_, l: string) => l.toLowerCase());

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30, São Paulo) — o mesmo das Fases 0–6. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "operadorA", email: "usuario2@e2e.invalid" }, // apontamento + realizados + ocorrências + escala_fechamento
  { id: "operadorB", email: "usuario1@e2e.invalid" }, // ausências + apontamento + realizados + ocorrências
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
const wsl = (args: string[], input?: string) => execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", ...args], { encoding: "utf8", input, maxBuffer: 512 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
export async function recriarBanco(semente?: string) {
  wsl(["bash", `${AQUI_WSL}/ambiente.sh`, "banco", DB, ...(semente ? [`${AQUI_WSL}/${semente}`] : [])]);
  for (let i = 0; i < 40; i++) {
    const s = await fetch(`${GATEWAY}/__saude`).then((r) => r.json()).catch(() => null);
    if (s?.postgrest === 200) { await new Promise((r) => setTimeout(r, 1500)); return; }
    await new Promise((r) => setTimeout(r, 1000));
  }
  throw new Error("PostgREST não voltou");
}
export function sql(q: string): string {
  return wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", DB, "-v", "ON_ERROR_STOP=1", "-c", q]).trim();
}

/** Todas as tabelas do schema public, linha a linha (JSON), numa única chamada. */
type Despejo = Record<string, string[]>;
export function despejarBanco(): Despejo {
  const gerar = `select string_agg(format('select %L || chr(9) || coalesce((select jsonb_agg(x)::text from public.%I x), ''[]'')', c.relname, c.relname), ' union all ') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' \\gexec\n`;
  const saida = wsl(["psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", DB, "-v", "ON_ERROR_STOP=1"], gerar);
  const r: Despejo = {};
  for (const linha of saida.split("\n")) {
    const i = linha.indexOf("\t"); if (i < 0) continue;
    r[linha.slice(0, i)] = (JSON.parse(linha.slice(i + 1)) as unknown[]).map((x) => JSON.stringify(x));
  }
  return r;
}
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g;
const VOLATEIS = /^(criado_em|created_at|atualizado_em|updated_at|alterado_em|registrado_em|quando|ultimo_acesso|hora_lancamento|gerado_em|em|ocorrido_em|data_registro|idempotency_key)$/;
function normalizarLinha(j: string, conhecidos: Set<string>): string {
  const o = JSON.parse(j) as Record<string, unknown>;
  const n: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(o).sort(([a], [b]) => a.localeCompare(b))) {
    if (VOLATEIS.test(k)) { n[k] = v == null ? null : "<instante>"; continue; }
    n[k] = v;
  }
  return JSON.stringify(n).replace(UUID, (u) => (conhecidos.has(u) ? u : "<novo>"));
}
/** Diferença normalizada entre dois despejos: linhas novas/alteradas (+) e removidas/alteradas (−) por tabela. */
/** `conhecidos` = ids da SEMENTE (banco recém-criado); ids gerados durante os testes viram "<novo>". */
export function diferencaBanco(antes: Despejo, depois: Despejo, conhecidos: Set<string>) {
  const r: Record<string, { total: number; mais: string[]; menos: string[] }> = {};
  for (const t of Object.keys({ ...antes, ...depois }).sort()) {
    const a = new Set(antes[t] ?? []); const d = new Set(depois[t] ?? []);
    const mais = [...d].filter((x) => !a.has(x)).map((x) => normalizarLinha(x, conhecidos)).sort();
    const menos = [...a].filter((x) => !d.has(x)).map((x) => normalizarLinha(x, conhecidos)).sort();
    if (mais.length || menos.length) r[t] = { total: d.size, mais, menos };
  }
  return r;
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

/** Abre uma rota e espera sair do "Carregando…" (shell ou acesso negado visível). */
export async function abrir(page: Page, rota: string, pronto?: string) {
  await page.goto(rota);
  await expect(page.locator(".stx-content-wrapper").first()).toBeVisible({ timeout: 120_000 });
  if (pronto) await expect(page.locator(pronto).first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(900);
}

/** Registro das chamadas de escrita (REST/RPC/API) feitas pelo navegador: método, caminho, corpo e status. */
export function gravarChamadas(page: Page) {
  const chamadas: { m: string; u: string; corpo: unknown; status?: number }[] = [];
  page.on("requestfinished", async (req) => {
    const m = req.method(); const url = new URL(req.url());
    if (m === "GET" || m === "OPTIONS" || m === "HEAD") return;
    if (!/\/(rest\/v1|auth\/v1|api)\//.test(url.pathname)) return;
    let corpo: unknown = req.postData();
    try { corpo = JSON.parse(String(corpo)); } catch { /* texto */ }
    const resp = await req.response();
    const q = [...url.searchParams.entries()].filter(([k]) => k !== "select").map(([k, v]) => `${k}=${v}`).sort().join("&");
    chamadas.push({ m, u: url.pathname.replace(/^.*?(\/rest\/v1|\/auth\/v1|\/api)/, "$1") + (q ? "?" + q : ""), corpo, status: resp?.status() });
  });
  return chamadas;
}
export function normalizarChamadas(c: unknown, conhecidos: Set<string>) {
  const senha = senhaDeTeste();
  return JSON.parse(JSON.stringify(c).split(senha).join("<senha-teste>")
    .replace(UUID, (u) => (conhecidos.has(u) ? u : "<novo>"))
    .replace(/"(idempotency_key|p_idempotency_key|chave_idempotencia)":"[^"]*"/g, '"$1":"<chave>"'));
}
export function uuidsDe(d: Despejo) {
  const s = new Set<string>();
  for (const linhas of Object.values(d)) for (const l of linhas) for (const u of l.match(UUID) ?? []) s.add(u);
  return s;
}

// ---------------- retrato da tela (mesmo extrator ANTES e DEPOIS) ----------------
// Regra: o DEPOIS mantém as classes stx-* e a ordem do DOM; todo elemento acrescentado SÓ para apresentação leva
// data-pxf7-extra (removido antes da leitura). Navegação global (barra superior, menu lateral) fica fora: não é desta fase.
export async function retrato(page: Page) {
  return page.locator(".stx-root").first().evaluate((raiz0) => {
    const raiz = raiz0.cloneNode(true) as HTMLElement;
    raiz.querySelectorAll("[data-pxf7-extra], .pxn-topo, .pxn-lateral, .pxn-fundo, .pxn-trilha-raiz, .stx-topbar, .stx-intel-trigger, .stx-sidebar, aside, nav, style, script, nextjs-portal")
      .forEach((e) => e.remove());
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    raiz.querySelectorAll("textarea").forEach((e) => { e.textContent = ""; }); // o valor vai em `campos` (tamanho), não no texto
    const vivos = [...(raiz0 as HTMLElement).querySelectorAll("input, select, textarea")];
    return {
      texto: t(raiz),
      titulos: [...raiz.querySelectorAll("h1, h2, h3, .stx-panel-title, .stx-modal-titulo")].map(t),
      botoes: [...raiz.querySelectorAll("button")].map((b) => `${t(b)}${b.getAttribute("title") ? ` {${b.getAttribute("title")}}` : ""}${(b as HTMLButtonElement).disabled ? " [desabilitado]" : ""}`),
      rotulos: [...raiz.querySelectorAll("label")].map(t),
      campos: vivos.filter((i) => !i.closest(".pxn-topo, .pxn-lateral, .stx-sidebar, aside, nav")).map((i) => {
        const e = i as HTMLInputElement;
        const tipo = e.tagName === "INPUT" ? e.type : e.tagName.toLowerCase();
        const val = tipo === "password" ? (e.value ? "<preenchida>" : "") : (e.tagName === "TEXTAREA" && e.value.length > 300 ? `<${e.value.length} caracteres>` : e.value);
        return `${tipo}|${e.placeholder ?? ""}|${val}|${tipo === "checkbox" || tipo === "radio" ? (e.checked ? "marcado" : "vazio") : ""}|${e.disabled ? "desabilitado" : ""}${e.readOnly ? "|somente-leitura" : ""}`;
      }),
      opcoes: [...raiz.querySelectorAll("select")].map((s) => [...s.querySelectorAll("option")].map(t)),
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
  await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(pasta, `${nome}.png`), fullPage: !!opts.inteira });
}

/** Painel de filtros (Realizados/Ausências): datas dd/mm/aaaa, período opcional, "Filtrar". */
export async function filtrarDatas(page: Page, ini: string, fim: string, periodo?: string) {
  if (!(await page.locator(".stx-apr-filtros-panel").isVisible())) await page.locator(".stx-apr-filtros-toggle").click();
  const d = page.locator(".stx-apr-filtros-panel").getByPlaceholder("dd/mm/aaaa");
  await d.nth(0).fill(ini); await d.nth(0).press("Escape");
  await d.nth(1).fill(fim); await d.nth(1).press("Escape");
  if (periodo) await page.locator(".stx-apr-filtros-panel select").first().selectOption({ label: periodo });
  await page.locator(".stx-apr-filtros-panel").getByRole("button", { name: "Filtrar" }).click();
  await page.waitForTimeout(2500);
}

