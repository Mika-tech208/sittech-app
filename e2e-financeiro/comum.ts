/* eslint-disable @typescript-eslint/no-explicit-any -- linhas JSON do PostgREST e referências livres */
// Utilitários dos testes da Fase 7 (Início executivo + telas financeiras).
import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = process.env.E2E_PASTA_REF || path.join(__dirname, "referencia");
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54321";
export const MODO = (process.env.E2E_MODO || "depois") as "antes" | "depois";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das fases anteriores. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");
/** Relógio alternativo: mês sem faturamento lançado (estado vazio do Início). */
export const AGORA_SEM_MES = new Date("2027-01-12T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "financeiro", email: "financeiro-integ@e2e.invalid" }, // financeiro + custo_hora + capacidade + previsao + produtos
  { id: "semfin", email: "previsao-integ@e2e.invalid" }, // só "previsao" (vê preço, SEM Financeiro)
  { id: "custohora", email: "custohora@e2e.invalid" }, // só "custo_hora" (sem Financeiro)
  { id: "operador", email: "operador-integ@e2e.invalid" }, // producao_real_apontamento + historico
  { id: "semperm", email: "semperm@e2e.invalid" }, // nenhuma permissão
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];
export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

type Extras = { externos: string[] };
export const test = base.extend<Extras>({
  externos: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos }, usar) => {
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
    await page.clock.setFixedTime(AGORA_E2E);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };

export function refJson(nome: string): string { return path.join(PASTA_REF, `${nome}.json`); }
/** ANTES: grava a referência. DEPOIS: compara com ela (nunca regrava). */
/** `aprovadas`: diferenças APROVADAS aplicadas à referência antes de comparar (cada uma documentada em docs/precision-ui/fase7). */
export function conferirRef(nome: string, valor: unknown, aprovadas?: (ref: any) => any) {
  const arq = refJson(nome);
  if (MODO === "antes") {
    fs.mkdirSync(PASTA_REF, { recursive: true });
    fs.writeFileSync(arq, JSON.stringify(valor, null, 2));
    return;
  }
  // Fase 9: opcionalmente guarda o obtido do DEPOIS (só para classificar diferenças; a comparação abaixo não muda).
  if (process.env.E2E_PASTA_DEPOIS) { fs.mkdirSync(process.env.E2E_PASTA_DEPOIS, { recursive: true }); fs.writeFileSync(path.join(process.env.E2E_PASTA_DEPOIS, `${nome}.json`), JSON.stringify(valor, null, 2)); }
  if (!fs.existsSync(arq)) throw new Error(`referência ausente: ${arq}`);
  let ref = JSON.parse(fs.readFileSync(arq, "utf8"));
  if (aprovadas) ref = aprovadas(ref);
  // Fase 9: E2E_TELA_SOFT=1 torna "suave" só a comparação de TELA (o teste continua REPROVADO, mas segue até o fim),
  // para que as comparações de BANCO seguintes não herdem um roteiro interrompido. Banco continua estrito.
  if (process.env.E2E_TELA_SOFT && !nome.startsWith("banco-")) { expect.soft(valor, `conteúdo × referência ANTES (${nome})`).toEqual(ref); return; }
  expect(valor, `conteúdo × referência ANTES (${nome})`).toEqual(ref);
}

/** Abre a rota e espera a tela sair de "Carregando…" (moldura nova ou antiga). */
export async function abrir(page: Page, url: string) {
  await page.goto(url);
  await expect(page.locator(".pxn-topo, .stx-sidebar").first()).toBeVisible({ timeout: 90_000 });
  await page.waitForTimeout(1800);
}

export async function alternarModoPrivado(page: Page) {
  await page.getByRole("button", { name: /Ocultar valores|Mostrar valores/ }).first().click();
  await page.waitForTimeout(300);
}

/** Leitura direta do banco isolado pelo gateway (token de admin obtido no login simulado). */
export async function rest<T = unknown>(caminho: string, init?: RequestInit): Promise<T> {
  const tok = await (await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin1@e2e.invalid", password: senhaDeTeste() }) })).json();
  const r = await fetch(`${GATEWAY}/rest/v1/${caminho}`, { ...init, headers: { authorization: `Bearer ${tok.access_token}`, apikey: "local", "content-type": "application/json", ...(init?.headers || {}) } });
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

/** Estado das tabelas que as telas gravam (sem ids/datas de criação), ordenado — para comparar ANTES × DEPOIS. */
export async function estadoBanco() {
  const ord = (a: unknown[]) => a.map((x) => JSON.stringify(x)).sort();
  const fixos = await rest<any[]>("fixed_costs?select=descricao,valor,ativo,categorias(nome)");
  const pontuais = await rest<any[]>("variable_entries?select=mes,descricao,valor,categorias(nome)");
  const categorias = await rest<any[]>("categorias?select=nome");
  const fats = await rest<any[]>("faturamentos?select=mes,num_funcionarios,custo_funcionarios_total,custo_fixo_total");
  const receitas = await rest<any[]>("receitas?select=data,descricao,valor,idempotency_key,faturamentos(mes)");
  const periodos = await rest<any[]>("periodos?select=id,nome,inicio,fim");
  const config = await rest<any[]>("configuracoes_empresa?select=dias_uteis,dias_uteis_semana");
  return {
    fixos: ord(fixos), pontuais: ord(pontuais), categorias: ord(categorias), faturamentos: ord(fats),
    // a chave de idempotência é aleatória por tentativa: compara só se existe
    receitas: ord(receitas.map((r) => ({ ...r, idempotency_key: r.idempotency_key ? "uuid" : null }))),
    periodos: ord(periodos), config: ord(config),
  };
}

/** URLs (caminho + select) pedidas ao gateway pela página — para a checagem de rede por perfil. */
export function gravarRede(page: Page) {
  const urls = new Set<string>();
  page.on("request", (req) => {
    const u = new URL(req.url());
    if (!u.port || u.port !== new URL(GATEWAY).port) return;
    if (!u.pathname.startsWith("/rest/v1/")) return;
    const sel = u.searchParams.get("select");
    urls.add(`${req.method()} ${u.pathname}${sel ? `?select=${sel}` : ""}`);
  });
  return () => [...urls].sort();
}

/** Página nova num contexto do perfil (bloqueia tudo fora do localhost; relógio fixo). Devolve também o fechamento com checagem. */
export async function paginaDe(browser: import("@playwright/test").Browser, perfil: PerfilId, opts: { agora?: Date; w?: number; h?: number; tema?: "light" | "dark" } = {}) {
  const ctx = await browser.newContext({
    storageState: estadoDe(perfil), baseURL: process.env.E2E_BASE || "http://127.0.0.1:3100",
    viewport: { width: opts.w ?? 1440, height: opts.h ?? 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: (opts.w ?? 1440) < 1024,
  });
  if (opts.tema) await ctx.addInitScript(([t]) => { try { localStorage.setItem("sittech-theme", t as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [opts.tema] as const);
  const externos: string[] = [];
  const page = await ctx.newPage();
  await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
  await page.clock.setFixedTime(opts.agora ?? AGORA_E2E);
  const fechar = async () => { await ctx.close(); expect(externos, "requisições externas bloqueadas").toEqual([]); };
  return { page, ctx, fechar };
}

/** Normalização para os perfis SEM Financeiro nas telas da Frente C: valores em R$ (inclusive "R$ 0,00") e "—" viram "<$>";
 *  o aviso de valor oculto sai da comparação. É a ÚNICA diferença aprovada (V15: nunca "R$ 0,00" no lugar de valor oculto). */
export function semValores<T>(x: T): T {
  const o: any = JSON.parse(JSON.stringify(x, (k, v) => {
    if (k === "aviso") return undefined;
    // o tom (cor por margem) é do valor ocultado: some junto com ele
    if (k === "tom" || k === "tomSub") return undefined;
    if (typeof v === "string") return v.replace(/−?\s?-?R\$\s?[\d.,•]+/g, "<$>").replace(/-?\d+(?:\.\d+)?%/g, "<$>").replace(/(^|\s)—(?=\s|$)/g, "$1<$>")
      // espaço/sinal "−" antes do valor: o regex de R$ já o consome no texto antigo; aqui fica igual nos dois lados
      .replace(/\s*−?\s*<\$>/g, "<$>");
    return v;
  }));
  // barras proporcionais por categoria (revelam o tamanho relativo dos custos) e cor do histórico: ocultas sem Financeiro
  if (o?.categorias?.itens) o.categorias.itens = o.categorias.itens.map((i: any[]) => i.slice(0, 2));
  if (o?.historico?.linhas) o.historico.linhas = o.historico.linhas.map((l: any[]) => l.slice(0, 5));
  // a pizza de custos por categoria do BI não é desenhada sem Financeiro
  if (o && "pizza" in o && "graficos" in o) o.pizza = null;
  return o;
}
