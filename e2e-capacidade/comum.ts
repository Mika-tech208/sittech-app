// Utilitários dos testes da tela de Capacidade semanal (Fase 5).
import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = process.env.E2E_PASTA_REF || path.join(__dirname, "referencia"); // integração: régua "main atual sem redesign"
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/Sittech-Fase5/capacidade"; // integração: não sobrescrever as imagens das fases
export const BASE = process.env.E2E_BASE || "http://127.0.0.1:3102";
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54324";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das Fases 0–4. A tela abre na semana de 30/11. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

/** Semanas dos cenários (dados-sinteticos.sql), na ordem em que a seta "›" as alcança a partir de 30/11. */
export const SEMANAS = [
  { id: "30-11", passos: 0, cenario: "rotas alternativas (indicadores indisponíveis)" },
  { id: "07-12", passos: 1, cenario: "semana vazia" },
  { id: "14-12", passos: 2, cenario: "capacidade suficiente" },
  { id: "21-12", passos: 3, cenario: "sobrecarga, recursos compartilhados, máquina indisponível, 4 dias" },
] as const;
export type SemanaId = (typeof SEMANAS)[number]["id"];

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "capacidade", email: "capacidade@e2e.invalid" }, // sintético: só a permissão "capacidade" (sem Financeiro)
  { id: "usuario1", email: "usuario1@e2e.invalid" }, // sem a permissão "capacidade"
  // Fase 5b (refino): perfis extras do banco sittech_e2e_capref (só existem lá; o login dos demais bancos não os usa)
  { id: "capprev", email: "capprev@e2e.invalid" }, // capacidade + previsão: vê preço, SEM Financeiro (perfil-sem-financeiro.sql)
  { id: "financeiro", email: "financeiro-integ@e2e.invalid" }, // financeiro + gestão (perfis-integracao.sql do modelo da integração)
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

/** Contexto novo com sessão do perfil, relógio fixo e rede externa bloqueada. */
export async function novaPagina(browser: Browser, perfil: PerfilId, opts: { w?: number; h?: number; tema?: "light" | "dark" } = {}) {
  const w = opts.w ?? 1440, h = opts.h ?? 900;
  const ctx = await browser.newContext({
    storageState: estadoDe(perfil), baseURL: BASE, viewport: { width: w, height: h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: w < 1024,
  });
  if (opts.tema) await ctx.addInitScript(([tema]) => { try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [opts.tema] as const);
  const page = await ctx.newPage();
  await page.route(EXTERNO, (r) => r.abort());
  await page.clock.setFixedTime(AGORA_E2E);
  return { ctx, page };
}

export async function abrirCapacidade(page: Page) {
  await page.goto("/capacidade");
  await expect(page.getByRole("heading", { name: "Capacidade semanal", level: 1 })).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(800); // indisponibilidade efetiva (RPC) e modelos de rota chegam logo depois do 1º desenho
}

/** Avança `passos` semanas pela seta da tela (antiga: pílula "›"; nova: botão "Próxima semana"). */
export async function avancarSemanas(page: Page, passos: number) {
  for (let i = 0; i < passos; i++) {
    const nova = page.getByRole("button", { name: "Próxima semana" });
    if (await nova.count()) await nova.click(); else await page.locator(".stx-cap-week-pill").nth(1).click();
    await page.waitForTimeout(250);
  }
}

/**
 * Estado normalizado da tela — o MESMO formato extraído da antiga (antes) e da nova (depois).
 * Textos com espaços colapsados; `tom` = cor semântica que a tela usava (warning | danger | accent | muted | "").
 */
export interface EstadoCap {
  semana: string;
  erros: string[];
  vazios: string[];
  indisponiveis: string[];
  resumo: { tipo: string; texto: string }[];
  numeros: { rotulo: string; valor: string; tom: string }[];
  alocacaoRef: string;
  alocacao: { produto: string; lucro: string; previsto: string; alocado: string; tomAlocado: string; situacao: string; tomSituacao: string }[];
  operacoes: { operacao: string; uso: string; sobrecarga: boolean; detalhe: string }[];
  maquinas: { operacao: string; nome: string; ligada: boolean; emParada: boolean }[];
  avisoSemana: string;
  explicacao: string;
  dias: string;
  padraoDias: string;
}

/** Extrai o estado da tela ANTIGA (classes stx-cap-*). */
export async function extrairAntes(page: Page): Promise<EstadoCap> {
  return page.locator(".stx-content-wrapper").evaluate((raiz) => {
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    const tom = (el: Element | null | undefined) => {
      const m = el?.getAttribute("style")?.match(/var\(--(warning|danger|accent|text-3)\)/)?.[1] ?? "";
      return m === "text-3" ? "muted" : m;
    };
    const secOp = [...raiz.querySelectorAll(".stx-cap-section")].find((s) => t(s.querySelector("h2")) === "Capacidade por operação");
    const linhasOp = secOp ? [...secOp.querySelectorAll(":scope > div > div")] : [];
    const ctx = raiz.querySelector(".stx-cap-context");
    const ctxRefs = ctx ? [...ctx.querySelectorAll("p.stx-cap-ref")] : [];
    return {
      semana: t(raiz.querySelector(".stx-cap-week-label")),
      erros: [...raiz.querySelectorAll(".stx-save-error")].map(t),
      vazios: [...raiz.querySelectorAll(".stx-empty")].map(t),
      indisponiveis: [...raiz.querySelectorAll("[data-indicador-indisponivel]")].map(t),
      resumo: [...raiz.querySelectorAll(".stx-cap-resumo-linha")].map((l) => {
        const ic = l.querySelector(".stx-cap-resumo-icone");
        return { tipo: ic?.classList.contains("on") ? "on" : ic?.classList.contains("danger") ? "danger" : "info", texto: t(l.children[1]) };
      }),
      numeros: [...raiz.querySelectorAll(".stx-cap-hero-row > div")].map((d) => ({ rotulo: t(d.children[0]), valor: t(d.children[1]), tom: tom(d.children[1]) })),
      alocacaoRef: t(raiz.querySelector(".stx-cap-section-head .stx-cap-ref")),
      alocacao: [...raiz.querySelectorAll(".stx-cap-table-row")].map((r) => {
        const c = [...r.children];
        return { produto: t(c[0]), lucro: t(c[1]), previsto: t(c[2]), alocado: t(c[3]), tomAlocado: tom(c[3]), situacao: t(c[4]), tomSituacao: tom(c[4]) };
      }),
      operacoes: linhasOp.map((d) => {
        const topo = d.children[0];
        return { operacao: t(topo?.children[0]), uso: t(topo?.children[1]), sobrecarga: tom(topo?.children[1]?.querySelector("b")) === "danger", detalhe: t(d.querySelector("p.stx-cap-ref")) };
      }),
      maquinas: [...raiz.querySelectorAll(".stx-cap-toggle-row")].map((r) => ({
        operacao: t(r.parentElement?.querySelector("p.stx-cap-ref")),
        nome: t(r.children[0]),
        ligada: !!r.querySelector(".stx-cap-toggle.on"),
        emParada: r.hasAttribute("title"),
      })),
      avisoSemana: t(ctxRefs.find((p) => t(p).startsWith("Vale só"))),
      explicacao: t(ctxRefs.find((p) => t(p).startsWith("Cruza"))),
      dias: t(ctxRefs.find((p) => t(p).startsWith("Esta semana"))),
      padraoDias: (ctx?.querySelector("input") as HTMLInputElement | null)?.value ?? "",
    };
  });
}

/** Extrai o estado da tela NOVA (Precision UI, data-testid) no MESMO formato. */
export async function extrairDepois(page: Page): Promise<EstadoCap> {
  return page.getByTestId("capacidade-pagina").evaluate((raiz) => {
    const t = (el: Element | null | undefined) => (el?.textContent ?? "").replace(/\s+/g, " ").trim();
    const q = (el: Element, id: string) => el.querySelector(`[data-testid="${id}"]`);
    const qa = (el: Element, id: string) => [...el.querySelectorAll(`[data-testid="${id}"]`)];
    const tom = (el: Element | null) => el?.getAttribute("data-tom") ?? "";
    return {
      semana: t(q(raiz, "cap-semana")),
      erros: qa(raiz, "cap-erro").map(t),
      vazios: qa(raiz, "cap-vazio").map(t),
      indisponiveis: [...raiz.querySelectorAll("[data-indicador-indisponivel]")].map(t),
      resumo: qa(raiz, "cap-resumo-linha").map((l) => ({ tipo: l.getAttribute("data-tipo") ?? "", texto: t(q(l, "cap-resumo-texto")) })),
      numeros: qa(raiz, "cap-numero").map((d) => ({ rotulo: t(q(d, "cap-numero-rotulo")), valor: t(q(d, "cap-numero-valor")), tom: tom(d) })),
      alocacaoRef: t(q(raiz, "cap-alocacao-ref")),
      alocacao: qa(raiz, "cap-alocacao-linha").map((r) => ({
        produto: t(q(r, "produto")), lucro: t(q(r, "lucro")), previsto: t(q(r, "previsto")),
        alocado: t(q(r, "alocado")), tomAlocado: tom(q(r, "alocado")), situacao: t(q(r, "situacao")), tomSituacao: tom(q(r, "situacao")),
      })),
      operacoes: qa(raiz, "cap-operacao").map((d) => ({
        operacao: t(q(d, "operacao")), uso: t(q(d, "uso")), sobrecarga: d.getAttribute("data-sobrecarga") === "true", detalhe: t(q(d, "detalhe")),
      })),
      maquinas: qa(raiz, "cap-maquina").map((r) => ({
        operacao: r.getAttribute("data-operacao") ?? "", nome: t(q(r, "nome")),
        ligada: q(r, "interruptor")?.getAttribute("aria-checked") === "true", emParada: r.getAttribute("data-em-parada") === "true",
      })),
      avisoSemana: t(q(raiz, "cap-aviso-semana")),
      explicacao: t(q(raiz, "cap-explicacao")),
      dias: t(q(raiz, "cap-dias")),
      padraoDias: (q(raiz, "cap-padrao-dias")?.querySelector("input") as HTMLInputElement | null)?.value ?? (q(raiz, "cap-padrao-dias") as HTMLInputElement | null)?.value ?? "",
    };
  });
}

/** Lê o estado de cada semana dos cenários (mesma página, seta por seta). */
export async function estadoDasSemanas(page: Page, extrair: (p: Page) => Promise<EstadoCap>) {
  const r: Record<string, EstadoCap> = {};
  let atual = 0;
  for (const s of SEMANAS) {
    await avancarSemanas(page, s.passos - atual);
    atual = s.passos;
    await page.waitForTimeout(300);
    r[s.id] = await extrair(page);
  }
  return r;
}

export async function lerGatewayLog(): Promise<{ method: string; url: string; body?: unknown }[]> {
  const r = await fetch(`${GATEWAY}/__log`);
  return r.ok ? r.json() : [];
}

/** Leitura direta do banco isolado pelo gateway (token do admin de teste). */
export async function rest<T = unknown>(caminho: string, init?: RequestInit): Promise<T> {
  const tok = await (await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin1@e2e.invalid", password: senhaDeTeste() }) })).json();
  const r = await fetch(`${GATEWAY}/rest/v1/${caminho}`, { ...init, headers: { authorization: `Bearer ${tok.access_token}`, apikey: "local", "content-type": "application/json", ...(init?.headers || {}) } });
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

export type Captura = { nome: string; perfil: PerfilId; w: number; h: number; tema: "light" | "dark"; inteira?: boolean; semana?: number; antes?: (p: Page) => Promise<void> };

/** Abre /capacidade num contexto novo (tema e tamanho dados), vai à semana pedida, executa `antes` e grava a imagem. */
export async function capturar(browser: Browser, c: Captura) {
  fs.mkdirSync(PASTA_IMAGENS, { recursive: true });
  const { ctx, page: p } = await novaPagina(browser, c.perfil, { w: c.w, h: c.h, tema: c.tema });
  await abrirCapacidade(p);
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
  if (c.semana) await avancarSemanas(p, c.semana);
  await p.waitForTimeout(900);
  if (c.antes) await c.antes(p);
  await p.mouse.move(c.w - 2, c.h - 2);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(PASTA_IMAGENS, `${c.nome}.png`), fullPage: !!c.inteira });
  await ctx.close();
}

// ---------------------------------------------------------------------------------------------------------------------------
// Fase 5b (refino): a tela passou a escrever números em pt-BR. A comparação com a referência da integração (988cc99) desfaz
// SÓ a formatação, regra por regra (documentadas em docs/precision-ui/fase5b/capacidade-refino.md), e exige o resto idêntico:
//   R1  separador de milhar "20.000" -> "20000" (só grupos de 3 dígitos depois de 1–3 dígitos; números antigos nunca tinham)
//   R2  vírgula decimal "34,9" -> "34.9" (só dígito,dígito; vírgula de lista tem espaço depois)
//   R3  unidade de horas com espaço "34,9 h" -> "34.9h" (só dígito + espaço + h isolado)
// Nenhuma regra mexe em valor: só remove/ troca caractere de formatação.
export function desformatarTexto(s: string): string {
  return s
    .replace(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+)(?![\d])/g, (m) => m.replace(/\./g, "")) // R1
    .replace(/(\d),(\d)/g, "$1.$2") // R2
    .replace(/(\d) h(?![\p{L}])/gu, "$1h"); // R3
}
export function desformatarEstado(e: EstadoCap): EstadoCap {
  const d = desformatarTexto;
  return {
    ...e,
    resumo: e.resumo.map((r) => ({ ...r, texto: d(r.texto) })),
    numeros: e.numeros.map((n) => ({ ...n, valor: d(n.valor) })),
    alocacao: e.alocacao.map((a) => ({ ...a, lucro: d(a.lucro), previsto: d(a.previsto), alocado: d(a.alocado), situacao: d(a.situacao) })),
    operacoes: e.operacoes.map((o) => ({ ...o, uso: d(o.uso), detalhe: d(o.detalhe) })),
  };
}
export const desformatarSemanas = (m: Record<string, EstadoCap>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, desformatarEstado(v)]));

/** Régua de cada operação: nome acessível (role=img) — o % do aria-label tem de continuar o mesmo. */
export async function ariaReguas(page: Page): Promise<{ operacao: string; aria: string }[]> {
  return page.getByTestId("cap-operacao").evaluateAll((els) => els.map((el) => ({
    operacao: (el.querySelector('[data-testid="operacao"]')?.textContent ?? "").trim(),
    aria: el.querySelector('[role="img"]')?.getAttribute("aria-label") ?? "",
  })));
}
