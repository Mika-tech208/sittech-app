// Utilitários dos testes da tela de Escala de Produção (Fase 6).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = process.env.E2E_PASTA_REF || path.join(__dirname, "referencia");
export const PASTA_RESULT = path.join(__dirname, "resultados");
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/Sittech-Fase6/escala";
export const PREFIXO = process.env.E2E_PREFIXO || "depois"; // antes (988cc99) | depois (redesign)
export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3101";
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54323";
export const BANCO = "sittech_e2e_escala";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das Fases 0–5. M3 de 01/12 em andamento. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

/** Semanas dos cenários, na ordem em que a seta "›" as alcança a partir de 30/11. */
export const SEMANAS = [
  { id: "30-11", passos: 0, cenario: "grade de 16, estados de período, alertas, recursos" },
  { id: "07-12", passos: 1, cenario: "grade de 25 (tudo futuro)" },
  { id: "14-12", passos: 2, cenario: "grade de 50" },
  { id: "21-12", passos: 3, cenario: "previsão sem escala" },
  { id: "28-12", passos: 4, cenario: "sem previsão" },
] as const;

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "escala", email: "escala@e2e.invalid" }, // sintético: só escala_producao (sem relatórios, sem Financeiro)
  { id: "semperm", email: "semperm@e2e.invalid" }, // sem nenhuma permissão
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];
export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

/** psql no banco isolado (WSL). Só arquivos deste diretório. */
export function psqlArquivo(arq: string): string {
  return execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-q", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-f",
    `/mnt/c/dev/sittech-app/.worktrees/feat-escala/e2e-escala/${arq}`], { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
}
export function psql(sql: string): string {
  return execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-q", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", BANCO, "-v", "ON_ERROR_STOP=1", "-c", sql],
    { encoding: "utf8", maxBuffer: 512 * 1024 * 1024, env: { ...process.env, MSYS_NO_PATHCONV: "1" } });
}

const EXTERNO = /^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/;

type Extras = { externos: string[] };
export const test = base.extend<Extras>({
  externos: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos }, usar) => {
    await page.route(EXTERNO, (r) => { externos.push(r.request().url()); return r.abort(); });
    await page.clock.setFixedTime(AGORA_E2E);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };

export async function novaPagina(browser: Browser, perfil: PerfilId, opts: { w?: number; h?: number; tema?: "light" | "dark"; toque?: boolean } = {}) {
  const w = opts.w ?? 1440, h = opts.h ?? 900;
  const ctx = await browser.newContext({
    storageState: estadoDe(perfil), baseURL: BASE, viewport: { width: w, height: h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: opts.toque ?? w < 1024,
  });
  await ctx.addInitScript(([tema]) => { try { if (tema) localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [opts.tema ?? ""] as const);
  const page = await ctx.newPage();
  await page.route(EXTERNO, (r) => r.abort());
  await page.clock.setFixedTime(AGORA_E2E);
  return { ctx, page };
}

/** Abre a Escala e espera o fim do carregamento (grade, vazio ou acesso negado). */
export async function abrirEscala(page: Page) {
  await page.goto("/escala-producao");
  await expect(page.getByRole("heading", { name: "Escala de Produção", level: 1 }).or(page.getByText(/acesso/i).first())).toBeVisible({ timeout: 90_000 });
  await esperarCarregar(page);
}
export async function esperarCarregar(page: Page) {
  await expect(page.getByText("Carregando…", { exact: true })).toHaveCount(0, { timeout: 60_000 });
  await page.waitForTimeout(1200); // liberação por período (RPC), selo e lista de relatórios chegam depois do 1º desenho
}

export async function avancarSemanas(page: Page, passos: number) {
  for (let i = 0; i < passos; i++) {
    await page.getByRole("button", { name: "Próxima semana" }).click();
    await page.waitForTimeout(200);
  }
  if (passos) await esperarCarregar(page);
}

/** Seleciona um dia pelo rótulo "ter., 01/12" (o rótulo do botão começa com ele nas duas telas). */
export async function escolherDia(page: Page, rotulo: string) {
  await page.getByRole("button", { name: new RegExp(`^${rotulo.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }).first().click();
  await page.waitForTimeout(300);
}

/**
 * Estado normalizado da tela — o MESMO formato extraído da tela antiga (antes) e da nova (depois).
 * Textos com espaços colapsados. Estado do período: passado | atual | futuro (pela célula/coluna).
 */
export interface EstadoEscala {
  semana: string;
  titulo: string;
  acoes: { texto: string; habilitado: boolean }[];
  selo: string;
  avisos: string[];
  vazio: string;
  status: string;
  dias: { rotulo: string; ativo: boolean }[];
  colunas: { periodo: string; horario: string; selo: string }[];
  linhas: { funcionario: string; celulas: { texto: string; clicavel: boolean; titulo: string }[] }[];
  alertas: string[];
  divisao: string[];
  recursos: { maquina: string; situacao: string; botao: string }[];
  recursosNota: string;
}

const t = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();

/** Tela ANTIGA (988cc99): classes stx-esc-*. */
export async function extrairAntes(page: Page): Promise<EstadoEscala> {
  return page.locator(".stx-content-wrapper").evaluate((raiz) => {
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    const header = raiz.querySelector(".stx-header");
    const navs = [...raiz.querySelectorAll(".stx-esc-nav")];
    const paineis = [...raiz.querySelectorAll(".stx-esc-painel")];
    const pAlertas = paineis.find((p) => t(p.querySelector("h2")) === "Alertas gerenciais");
    const pDiv = raiz.querySelector('[data-testid="divisao-rotas"]');
    const pRec = paineis.find((p) => t(p.querySelector("h2")).startsWith("Recursos"));
    const tabela = raiz.querySelector(".stx-esc-scroll table");
    return {
      semana: t(navs[0]?.querySelector("span")),
      titulo: t(raiz.querySelector("h1")),
      acoes: header ? [...header.querySelectorAll("button.stx-add-btn")].map((b) => ({ texto: t(b), habilitado: !(b as HTMLButtonElement).disabled })) : [],
      selo: t(header?.querySelector('[role="status"]')),
      avisos: [...raiz.querySelectorAll(".stx-esc-banner")].map((b) => t(b)),
      vazio: t(raiz.querySelector(".stx-empty")),
      status: t(raiz.querySelector(".stx-esc-status")),
      dias: navs[1] ? [...navs[1].querySelectorAll("button")].map((b) => ({ rotulo: t(b), ativo: b.classList.contains("ativo") })) : [],
      colunas: tabela ? [...tabela.querySelectorAll("thead th")].slice(1).map((th) => ({
        periodo: t(th.firstChild as Element) || (th.childNodes[0]?.textContent ?? "").trim(),
        horario: t(th.querySelector(".stx-esc-resumo-periodo")),
        selo: t(th.querySelector('[data-testid="nao-liberado"]')),
      })) : [],
      linhas: tabela ? [...tabela.querySelectorAll("tbody tr")].map((tr) => {
        const tds = [...tr.children];
        return {
          funcionario: t(tds[0]),
          celulas: tds.slice(1).map((td) => {
            const c = td.querySelector(".stx-esc-cell");
            return { texto: t(c), clicavel: c?.getAttribute("role") === "button", titulo: c?.getAttribute("title") ?? "" };
          }),
        };
      }) : [],
      alertas: pAlertas ? [...pAlertas.querySelectorAll(".stx-esc-linha, p.stx-esc-muted")].map((l) => t(l)) : [],
      divisao: pDiv ? [...pDiv.querySelectorAll("tr")].map((r) => [...r.children].map((c) => t(c)).join(" | ")) : [],
      recursos: pRec ? [...pRec.querySelectorAll(".stx-esc-linha")].map((l) => ({ maquina: t(l.querySelector("b")), situacao: t(l.querySelector("span > span")), botao: t(l.querySelector("button")) })) : [],
      recursosNota: pRec ? t(pRec.querySelector("p.stx-esc-muted")) : "",
    };
  });
}

/** Tela NOVA (Precision UI): data-testid esc-*. */
export async function extrairDepois(page: Page): Promise<EstadoEscala> {
  return page.getByTestId("escala-pagina").evaluate((raiz) => {
    const t = (el: Element | null | undefined) => {
      if (!el) return "";
      const c = el.cloneNode(true) as Element;
      c.querySelectorAll("[data-decorativo], [aria-hidden=\"true\"], .px-sr-only").forEach((x) => x.remove()); // marcas só visuais (ícones, glifos, "hoje", legenda) e prefixo de leitor de tela fora do conteúdo
      return (c.textContent ?? "").replace(/\s+/g, " ").trim();
    };
    const q = (el: Element | null | undefined, id: string) => el?.querySelector(`[data-testid="${id}"]`) ?? null;
    const qa = (el: Element | null | undefined, id: string) => (el ? [...el.querySelectorAll(`[data-testid="${id}"]`)] : []);
    const grade = q(raiz, "esc-grade");
    const pRec = q(raiz, "esc-recursos");
    const pAl = q(raiz, "esc-alertas");
    const pDiv = q(raiz, "divisao-rotas");
    return {
      semana: t(q(raiz, "esc-semana")),
      titulo: t(raiz.querySelector("h1")),
      acoes: qa(raiz, "esc-acao").map((b) => ({ texto: t(b), habilitado: !(b as HTMLButtonElement).disabled })),
      selo: t(q(raiz, "esc-selo")?.querySelector('[role="status"]')),
      avisos: qa(raiz, "esc-aviso").map((b) => t(b)),
      vazio: t(q(raiz, "esc-vazio")),
      status: t(q(raiz, "esc-status")),
      dias: qa(raiz, "esc-dia").map((b) => ({ rotulo: t(b), ativo: b.getAttribute("aria-pressed") === "true" })),
      colunas: qa(grade, "esc-coluna").map((th) => ({ periodo: t(q(th, "esc-periodo")), horario: t(q(th, "esc-horario")), selo: t(q(th, "nao-liberado")) })),
      linhas: qa(grade, "esc-linha").map((tr) => ({
        funcionario: t(q(tr, "esc-funcionario")),
        celulas: qa(tr, "esc-celula").map((c) => ({ texto: t(c), clicavel: c.getAttribute("data-clicavel") === "true", titulo: c.getAttribute("data-titulo") ?? "" })),
      })),
      alertas: qa(pAl, "esc-alerta").map((l) => t(l)),
      divisao: pDiv ? [...pDiv.querySelectorAll("tr")].map((r) => [...r.children].map((c) => t(c)).join(" | ")) : [],
      recursos: qa(pRec, "esc-recurso").map((l) => ({ maquina: t(q(l, "esc-recurso-nome")), situacao: t(q(l, "esc-recurso-situacao")), botao: t(l.querySelector("button")) })),
      recursosNota: t(q(pRec, "esc-recursos-nota")),
    };
  });
}

export const extrair = (page: Page) => (PREFIXO === "antes" ? extrairAntes(page) : extrairDepois(page));

/** Estado de cada semana e de cada dia da semana (mesma página, seta por seta). */
export async function estadoCompleto(page: Page) {
  const r: Record<string, EstadoEscala> = {};
  let atual = 0;
  for (const s of SEMANAS) {
    await avancarSemanas(page, s.passos - atual);
    atual = s.passos;
    const e = await extrair(page);
    r[`${s.id}`] = e;
    for (const d of e.dias) {
      if (d.ativo) continue;
      await escolherDia(page, d.rotulo.split(" · ")[0]);
      r[`${s.id}/${d.rotulo}`] = await extrair(page);
    }
    if (e.dias.length) await escolherDia(page, e.dias.find((d) => d.ativo)!.rotulo.split(" · ")[0]);
  }
  return r;
}

export function salvarJson(nome: string, dados: unknown) {
  fs.mkdirSync(PASTA_REF, { recursive: true });
  fs.writeFileSync(path.join(PASTA_REF, nome), JSON.stringify(dados, null, 2));
}
export function lerJson<T>(nome: string): T {
  return JSON.parse(fs.readFileSync(path.join(PASTA_REF, nome), "utf8")) as T;
}
export { t as normalizar };
