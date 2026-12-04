// Utilitários dos testes da tela PREVISÃO SEMANAL (Fase 5).
import fs from "node:fs";
import path from "node:path";
import { execSync } from "node:child_process";
import { test as base, expect, type Page, type Browser } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = process.env.E2E_PASTA_REF || path.join(__dirname, "referencia"); // integração: régua "main atual sem redesign"
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || "C:/dev/Sittech-Fase5/previsao"; // integração: não sobrescrever as imagens das fases
export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54323";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das Fases 0–4. A tela abre na semana de 30/11. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "previsao", email: "previsao@e2e.invalid" }, // sintético: só a permissão "previsao" (sem Financeiro)
  { id: "usuario1", email: "usuario1@e2e.invalid" }, // sem a permissão "previsao"
  { id: "financeiro", email: "financeiro-integ@e2e.invalid" }, // integração (03/12): Financeiro sem admin (existe só nos bancos *_integ_modelo e cópias)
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

export const SEMANAS = {
  rotas: "Semana de 30/11 a 06/12/2026",
  atingivel: "Semana de 07/12 a 13/12/2026",
  naoAtingivel: "Semana de 14/12 a 20/12/2026",
  vazia: "Semana de 21/12 a 27/12/2026",
  legado: "Semana de 19/10 a 25/10/2026",
} as const;

/** Rótulo da semana exibida (tela antiga: .stx-prev-week-label; nova: WeekSelector .px-week__label). */
export async function rotuloSemana(page: Page): Promise<string> {
  return ((await page.locator(".stx-prev-week-label, .px-week__label").first().textContent()) || "").trim();
}

const paraData = (rotulo: string) => { const m = /(\d\d)\/(\d\d) a \d\d\/\d\d\/(\d{4})/.exec(rotulo)!; return new Date(`${m[3]}-${m[2]}-${m[1]}T12:00:00`).getTime(); };

/** Navega pelos botões ‹ › até a semana pedida (mesmo caminho do usuário; nada de URL nova). */
export async function irParaSemana(page: Page, alvo: string) {
  for (let i = 0; i < 80; i++) {
    const atual = await rotuloSemana(page);
    if (atual === alvo) { await esperarEstavel(page); return; }
    const voltar = paraData(alvo) < paraData(atual);
    const botao = page.locator(voltar
      ? ".stx-prev-week-nav button:first-child, .px-week button[aria-label='Semana anterior']"
      : ".stx-prev-week-nav button:last-child, .px-week button[aria-label='Próxima semana']").first();
    await botao.click();
    await page.waitForTimeout(120);
  }
  throw new Error(`não chegou em ${alvo}`);
}

const pendentes = new WeakMap<Page, Set<unknown>>();
/** Conta as requisições em andamento (REST/RPC/API) para esperar a tela assentar de verdade (apontado real e histórico são assíncronos). */
function instrumentar(page: Page) {
  if (pendentes.has(page)) return;
  const s = new Set<unknown>();
  pendentes.set(page, s);
  const rel = (u: string) => /\/(rest|storage)\/v1\/|\/api\//.test(u);
  page.on("request", (r) => { if (rel(r.url())) s.add(r); });
  page.on("requestfinished", (r) => s.delete(r));
  page.on("requestfailed", (r) => s.delete(r));
}

export async function abrirPrevisao(page: Page) {
  instrumentar(page);
  await page.goto("/previsao");
  await expect(page.getByRole("heading", { name: "Previsão semanal", level: 1 })).toBeVisible({ timeout: 90_000 });
  await esperarEstavel(page);
}

/** Espera o apontado real e o WIP chegarem (consultas assíncronas depois da carga). */
export async function esperarEstavel(page: Page) {
  const s = pendentes.get(page);
  let quietos = 0;
  for (let i = 0; i < 300 && quietos < 8; i++) { await page.waitForTimeout(150); quietos = !s || s.size === 0 ? quietos + 1 : 0; }
  await page.waitForTimeout(300);
}

export const BLOCOS = ["erros", "cabecalho", "simulacao", "painel", "andamento", "unificar", "itens", "dias", "meta", "cobertura", "wip", "realizado", "status", "resultado", "historico"] as const;
export type Bloco = (typeof BLOCOS)[number];
export type Conteudo = { ordem: Bloco[]; blocos: Partial<Record<Bloco, string[]>> };

/**
 * Conteúdo da tela por BLOCO, no MESMO formato para a tela antiga e a nova: sequência de textos visíveis no DOM (nós de texto, sem <style>),
 * mais o estado dos campos ("[x]"/"[ ]" para caixas, "[=valor]" para entradas). Os blocos da página nova trazem `data-pv="<bloco>"`;
 * os componentes filhos (não alterados) são achados pelas mesmas classes nas duas telas. `ordem` = ordem dos blocos no DOM.
 */
export async function extrairConteudo(page: Page): Promise<Conteudo> {
  return page.evaluate((nomes) => {
    const tokens = (raiz: Element): string[] => {
      const out: string[] = [];
      const andar = (n: Node) => {
        if (n.nodeType === Node.TEXT_NODE) { const t = (n.textContent || "").replace(/\s+/g, " ").trim(); if (t) out.push(t); return; }
        if (!(n instanceof Element)) return;
        const tag = n.tagName.toLowerCase();
        if (tag === "style" || tag === "script" || tag === "svg") return;
        if (n.hasAttribute("data-pv-novo")) return; // texto que só existe na apresentação nova (rótulos de domínio, régua) — documentado
        if (tag === "input") { const i = n as HTMLInputElement; out.push(i.type === "checkbox" || i.type === "radio" ? (i.checked ? "[x]" : "[ ]") : `[=${i.value}]`); return; }
        if (tag === "select") { out.push(`[sel=${(n as HTMLSelectElement).value}]`); }
        n.childNodes.forEach(andar);
      };
      andar(raiz);
      return out;
    };
    const secao = (h2: string) => [...document.querySelectorAll(".stx-prev-section")].find((s) => (s.querySelector(":scope > .stx-prev-section-head h2")?.textContent || "").trim() === h2);
    const painelCom = (t: string) => [...document.querySelectorAll(".stx-panel")].filter((p) => [...p.querySelectorAll(".stx-panel-title")].some((x) => (x.textContent || "").trim() === t))
      .find((p, _i, todos) => !todos.some((o) => o !== p && o.contains(p)));
    const achar: Record<string, () => Element[]> = {
      erros: () => [...document.querySelectorAll(".stx-content-wrapper > .stx-save-error")],
      cabecalho: () => [document.querySelector(".stx-prev-header")].filter(Boolean) as Element[],
      simulacao: () => [document.querySelector(".stx-simulacao-faixa")].filter(Boolean) as Element[],
      painel: () => {
        const row = document.querySelector(".stx-prev-hero-row");
        if (!row) return [];
        const els: Element[] = [row];
        let s = row.nextElementSibling;
        while (s && !s.classList.contains("stx-prev-grid")) { els.push(s); s = s.nextElementSibling; }
        return els;
      },
      andamento: () => [...document.querySelectorAll(".stx-prev-section")].filter((s) => s.querySelector(":scope > .stx-prev-table-head")),
      unificar: () => [...document.querySelectorAll('[data-testid="unificar-conector"]')],
      itens: () => [painelCom("Itens previstos")].filter(Boolean) as Element[],
      dias: () => [painelCom("Dias trabalhados")].filter(Boolean) as Element[],
      meta: () => [secao("Meta de faturamento")].filter(Boolean) as Element[],
      cobertura: () => [painelCom("Cobertura da equipe")].filter(Boolean) as Element[],
      wip: () => [painelCom("Estoque intermediário")].filter(Boolean) as Element[],
      realizado: () => [painelCom("Realizado manual (legado)") ?? painelCom("Itens realizados")].filter(Boolean) as Element[],
      status: () => [...document.querySelectorAll(".stx-prev-status")],
      resultado: () => [secao("Resultado da semana")].filter(Boolean) as Element[],
      historico: () => [secao("Histórico semanal")].filter(Boolean) as Element[],
    };
    const blocos: Record<string, string[]> = {};
    const pos: { nome: string; el: Element }[] = [];
    for (const nome of nomes) {
      const marcados = [...document.querySelectorAll(`[data-pv="${nome}"]`)];
      const els = marcados.length ? marcados : achar[nome]();
      if (!els.length) continue;
      blocos[nome] = els.flatMap(tokens);
      pos.push({ nome, el: els[0] });
    }
    pos.sort((a, b) => (a.el.compareDocumentPosition(b.el) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
    return { ordem: pos.map((p) => p.nome), blocos } as never;
  }, BLOCOS as unknown as string[]);
}

/**
 * Tabela integrada (04/12): conteúdo POR PRODUTO, no mesmo formato para a tela de base (lista "Itens previstos" + tabela de andamento
 * separadas) e para a tabela integrada (uma linha por produto). Chave = nome exibido na linha (normalização SÓ do teste; a tela casa
 * por id). Base: tokens da entrada da lista + tokens da linha de andamento SEM o nome repetido. Integrada: tokens da linha.
 * `fora` = linhas de "Produzido fora da previsão" (continuam separadas). Cada lista de tokens é comparada como multiconjunto (ordenada):
 * a ordem das colunas muda de propósito (Previsto · Valor · Possível · Atingibilidade · Apontado · Falta · % · Ações).
 */
export type LinhasPorProduto = { linhas: Record<string, string[]>; fora: Record<string, string[]>; ordem: string[] };
export async function extrairLinhasPorProduto(page: Page): Promise<LinhasPorProduto> {
  return page.evaluate(() => {
    const tokens = (raiz: Element): string[] => {
      const out: string[] = [];
      const andar = (n: Node) => {
        if (n.nodeType === Node.TEXT_NODE) { const t = (n.textContent || "").replace(/\s+/g, " ").trim(); if (t) out.push(t); return; }
        if (!(n instanceof Element)) return;
        const tag = n.tagName.toLowerCase();
        if (tag === "style" || tag === "script" || tag === "svg") return;
        if (n.hasAttribute("data-pv-novo")) return;
        n.childNodes.forEach(andar);
      };
      andar(raiz);
      return out;
    };
    const linhas: Record<string, string[]> = {};
    const fora: Record<string, string[]> = {};
    const ordem: string[] = [];
    const add = (alvo: Record<string, string[]>, nome: string, t: string[]) => { alvo[nome] = [...(alvo[nome] || []), ...t]; };
    const integradas = [...document.querySelectorAll("[data-pv-linha]")];
    if (integradas.length) {
      for (const l of integradas) {
        const t = tokens(l);
        const nome = (l.querySelector("[data-pv-nome]")?.textContent || t[0] || "").trim();
        add(linhas, nome, t); ordem.push(nome);
      }
      for (const r of document.querySelectorAll(".pxpv-ti__fora .stx-prev-table-row")) { const t = tokens(r); add(fora, t[0], t); }
    } else {
      const painel = [...document.querySelectorAll(".stx-panel")].find((p) => (p.querySelector(".stx-panel-title")?.textContent || "").trim() === "Itens previstos");
      for (const e of painel ? [...painel.querySelectorAll(".stx-entry")] : []) { const t = tokens(e); add(linhas, t[0], t); ordem.push(t[0]); }
      const secoes = [...document.querySelectorAll(".stx-prev-section")].filter((s) => s.querySelector(":scope > .stx-prev-table-head"));
      for (const s of secoes) {
        for (const r of s.querySelectorAll(".stx-prev-table-row:not(.total)")) {
          const t = tokens(r);
          if ((r as HTMLElement).style.gridTemplateColumns) add(fora, t[0], t); // "Produzido fora da previsão" (grade própria, 2 colunas)
          else add(linhas, t[0], t.slice(1)); // o nome já veio da entrada da lista
        }
      }
    }
    for (const k of Object.keys(linhas)) linhas[k].sort();
    for (const k of Object.keys(fora)) fora[k].sort();
    return { linhas, fora, ordem };
  });
}

/** Abre os detalhes que só existem quando expandidos (Status da programação). Recolhíveis já ficam no DOM. */
export async function expandirStatus(page: Page) {
  const b = page.locator(".stx-prev-status button.stx-status-header", { hasText: "Expandir" });
  if (await b.count()) { await b.first().click(); await page.waitForTimeout(200); }
}

export async function lerGatewayLog(): Promise<{ method: string; url: string; body?: unknown }[]> {
  const r = await fetch(`${GATEWAY}/__log`);
  return r.ok ? r.json() : [];
}

export type Captura = { nome: string; perfil: PerfilId; w: number; h: number; tema: "light" | "dark"; inteira?: boolean; semana?: string; antes?: (p: Page) => Promise<void> };

/** Abre /previsao num contexto novo (tema e tamanho dados), vai à semana, executa `antes` e grava a imagem. */
export async function capturar(browser: Browser, c: Captura) {
  fs.mkdirSync(PASTA_IMAGENS, { recursive: true });
  const ctx = await browser.newContext({
    storageState: estadoDe(c.perfil), baseURL: process.env.E2E_BASE || "http://127.0.0.1:3101", viewport: { width: c.w, height: c.h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: c.w < 1024,
  });
  await ctx.addInitScript(([tema]) => { try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [c.tema] as const);
  const p = await ctx.newPage();
  await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
  await p.clock.setFixedTime(AGORA_E2E);
  await abrirPrevisao(p);
  if (c.semana) await irParaSemana(p, c.semana);
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
  await p.waitForTimeout(800);
  if (c.antes) await c.antes(p);
  await p.mouse.move(c.w - 2, c.h - 2);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(PASTA_IMAGENS, `${c.nome}.png`), fullPage: !!c.inteira });
  // refino (Fase 5b): altura total da página, para medir a redução de rolagem antes × depois
  const altura = await p.evaluate(() => document.documentElement.scrollHeight);
  const arq = path.join(PASTA_IMAGENS, "alturas.json");
  const alturas = fs.existsSync(arq) ? JSON.parse(fs.readFileSync(arq, "utf8")) : {};
  alturas[c.nome] = { w: c.w, h: c.h, tema: c.tema, altura };
  fs.writeFileSync(arq, JSON.stringify(alturas, null, 2));
  await ctx.close();
}

/** Leitura direta do banco isolado pelo gateway (token de admin obtido no login simulado). */
export async function rest<T = unknown>(caminho: string, init?: RequestInit): Promise<T> {
  const tok = await (await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email: "admin1@e2e.invalid", password: senhaDeTeste() }) })).json();
  const r = await fetch(`${GATEWAY}/rest/v1/${caminho}`, { ...init, headers: { authorization: `Bearer ${tok.access_token}`, apikey: "local", "content-type": "application/json", ...(init?.headers || {}) } });
  const t = await r.text();
  return (t ? JSON.parse(t) : null) as T;
}

/**
 * DEFEITO PREEXISTENTE (não corrigido, hook protegido): useApontadoRealSemanas busca o apontado real em lotes de 6 semanas e, de forma
 * intermitente, o 2º lote (7ª semana em diante — aqui 07/12 e 14/12) não chega à tela: a linha mostra "—" numa carga e o valor na outra.
 * Reproduz igual na tela ANTIGA (duas execuções seguidas do ANTES divergem só nisso). Para comparar ANTES × DEPOIS sem esse ruído,
 * as linhas dessas duas semanas são retiradas do bloco "historico"; todas as outras linhas são comparadas.
 */
export const SEMANAS_HISTORICO_INSTAVEIS = ["07/12 a 13/12/2026", "14/12 a 20/12/2026"];
export function semRuidoHistorico(c: Conteudo): Conteudo {
  const h = c.blocos.historico;
  if (!h) return c;
  const out: string[] = [];
  let pulando = false;
  for (const t of h) {
    if (/^\d\d\/\d\d a \d\d\/\d\d\/\d{4}$/.test(t)) pulando = SEMANAS_HISTORICO_INSTAVEIS.includes(t);
    else if (t.startsWith("* A partir")) pulando = false;
    if (!pulando) out.push(t);
  }
  return { ...c, blocos: { ...c.blocos, historico: out } };
}

/**
 * Diferenças SÓ de apresentação, documentadas em docs/precision-ui/fase5/previsao.md, normalizadas nos dois lados antes de comparar:
 *  - cabeçalho: as setas "‹" "›" viraram ícones do WeekSelector (aria-label "Semana anterior"/"Próxima semana") e o emoji "🧪"
 *    virou o ícone FlaskConical; o título passou a vir antes do seletor de semana (PageHeader) → o cabeçalho é comparado como conjunto.
 *  - faixa da simulação: o prefixo "🧪 " do título virou ícone.
 */
export function normalizarApresentacao(c: Conteudo): Conteudo {
  // ids de produto (uuid) mudam a cada restauração dos dados sintéticos: o produto escolhido continua conferido pelo texto ao redor
  const blocos = Object.fromEntries(Object.entries(c.blocos).map(([k, v]) => [k, v!.map((t) => t.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, "<id>"))])) as Conteudo["blocos"];
  const semEmoji = (t: string) => t.replace(/^🧪\s*/u, "");
  // opções do select de produto: a consulta não define ordem e a ordem física muda quando os dados sintéticos são restaurados →
  // compara as opções como conjunto (grupos "nome ( R$ x )" depois de "Selecione um produto…")
  for (const [k, v] of Object.entries(blocos)) {
    const i0 = v!.indexOf("Selecione um produto…");
    if (i0 < 0) continue;
    let i = i0 + 1; const grupos: string[][] = [];
    while (i + 3 < v!.length && v![i + 1] === "(" && v![i + 3] === ")") { grupos.push(v!.slice(i, i + 4)); i += 4; }
    grupos.sort((a, b) => a.join("|").localeCompare(b.join("|")));
    (blocos as Record<string, string[]>)[k] = [...v!.slice(0, i0 + 1), ...grupos.flat(), ...v!.slice(i)];
  }
  if (blocos.cabecalho) blocos.cabecalho = blocos.cabecalho.filter((t) => t !== "‹" && t !== "›").map(semEmoji).sort();
  if (blocos.simulacao) blocos.simulacao = blocos.simulacao.map(semEmoji);
  return { ordem: c.ordem, blocos };
}

/**
 * Ordem dos blocos na tela NOVA: os mesmos blocos, agrupados em Programação → Capacidade → Andamento (mudança de layout pedida e
 * documentada). O teste exige o MESMO conjunto de blocos da referência, nesta ordem relativa.
 */
export const ORDEM_FASE5: Bloco[] = ["erros", "cabecalho", "simulacao", "painel", "unificar", "itens", "dias", "meta", "status", "cobertura", "wip", "andamento", "realizado", "resultado", "historico"];
/**
 * Refino de ergonomia (Fase 5b): faixa única no topo (cabeçalho + painel; a faixa da simulação logo abaixo) e área de trabalho em
 * duas colunas — principal (itens → andamento → realizado → cobertura → WIP → dias | meta) e lateral (status → resultado → histórico).
 * Mesmo conjunto de blocos; só a ordem relativa muda (documentado em docs/precision-ui/fase5b/previsao-refino.md).
 * E2E_ORDEM=fase5 volta à régua anterior (para rodar a suíte contra o código da integração 988cc99).
 */
export const ORDEM_REFINO: Bloco[] = ["erros", "cabecalho", "painel", "simulacao", "unificar", "itens", "andamento", "realizado", "cobertura", "wip", "dias", "meta", "status", "resultado", "historico"];
/**
 * Tabela integrada (04/12): a lista "Itens previstos" e a tabela de andamento viraram UMA tabela (uma linha por produto) dentro do
 * painel "Itens previstos" — o bloco "andamento" deixa de existir e o seu conteúdo passa a ser conferido dentro de "itens"
 * (por produto e como multiconjunto; ver previsao.e2e.ts). Demais blocos: mesma ordem do refino.
 * E2E_ORDEM=refino volta à régua do refino (para rodar a suíte contra o código de base 635c457).
 */
export const ORDEM_TABELA: Bloco[] = ORDEM_REFINO.filter((b) => b !== "andamento");
export const MODO_TABELA = !process.env.E2E_ORDEM || process.env.E2E_ORDEM === "tabela";
export const ORDEM_NOVA: Bloco[] = process.env.E2E_ORDEM === "fase5" ? ORDEM_FASE5 : process.env.E2E_ORDEM === "refino" ? ORDEM_REFINO : ORDEM_TABELA;
export const ordemEsperada = (antiga: Bloco[]) => antiga.filter((b) => ORDEM_NOVA.includes(b)).sort((a, b) => ORDEM_NOVA.indexOf(a) - ORDEM_NOVA.indexOf(b));

/** Volta o banco isolado aos dados sintéticos (idempotente) e regrava as fotos sintéticas no gateway (ids de produto mudam). */
export function restaurarDados() {
  // integração (03/12): E2E_SQL_DADOS/E2E_DB apontam para a cópia com a trava de nome do banco da integração
  const sql = process.env.E2E_SQL_DADOS || "/mnt/c/dev/sittech-app/.worktrees/feat-previsao/e2e-previsao/dados-sinteticos.sql";
  execSync(`wsl -e bash -lc "psql -X -h /tmp -p 55432 -U postgres -d ${process.env.E2E_DB || "sittech_e2e_previsao"} -v ON_ERROR_STOP=1 -q -f ${sql} >/dev/null"`, { stdio: "inherit" });
  execSync(`node "${path.join(__dirname, "fotos-sinteticas.mjs")}"`, { stdio: "ignore" });
}
