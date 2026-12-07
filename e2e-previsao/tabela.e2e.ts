// Tabela integrada da Previsão (04/12): o que só existe na apresentação nova — correspondência por ID, casos de dados (rotas,
// encerrado, excedente, sem fluxo, legado, futura, vazia), simulação, teclado, modos por largura e gravações idênticas às da base.
// Mesmo ambiente local isolado da suíte "previsao". Dados restaurados ao final de cada grupo que grava.
import fs from "node:fs";
import path from "node:path";
import type { Browser, Page, Request } from "@playwright/test";
import { test, expect, abrirPrevisao, irParaSemana, estadoDe, SEMANAS, rest, restaurarDados, esperarEstavel } from "./comum";
import { entrarSimulacao } from "./cenarios";

test.use({ storageState: estadoDe("admin") });

const linhas = (p: Page) => p.locator("[data-pv-linha]");
const linha = (p: Page, nome: string) => p.locator("[data-pv-linha]", { has: p.locator("[data-pv-nome]", { hasText: new RegExp(`^${nome.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}$`) }) });
const qtd = (n: number) => n.toLocaleString("pt-BR");

test("correspondência só por ID: cada linha é um item da semana (mesmo id, mesma ordem) e o Previsto é o do próprio item", async ({ page }) => {
  await abrirPrevisao(page);
  for (const [sem, iso] of [[SEMANAS.atingivel, "2026-12-07"], [SEMANAS.naoAtingivel, "2026-12-14"], [SEMANAS.legado, "2026-10-19"], [SEMANAS.rotas, "2026-11-30"]] as const) {
    await irParaSemana(page, sem);
    const [prev] = await rest<{ previsao_itens: { id: string; quantidade: number; tipo: string }[]; previsao_encerramentos: { produto_id: string; quantidade_original: number }[] }[]>(
      `previsoes?semana_inicio=eq.${iso}&select=previsao_itens(id,quantidade,tipo,produto_id),previsao_encerramentos(produto_id,quantidade_original)`);
    const doBanco = new Set(prev.previsao_itens.filter((i) => i.tipo === "previsto").map((i) => i.id));
    const ids = await linhas(page).evaluateAll((ls) => ls.map((l) => l.getAttribute("data-item-id")));
    expect(ids.length, `linhas em ${sem}`).toBe(doBanco.size);
    expect(new Set(ids), `ids em ${sem}`).toEqual(doBanco);
    expect(await page.locator("[data-pv-linha=andamento]").count(), "nenhuma linha de andamento sem item").toBe(0);
    for (const it of prev.previsao_itens.filter((i) => i.tipo === "previsto")) {
      const l = page.locator(`[data-item-id="${it.id}"]`);
      const enc = prev.previsao_encerramentos.find((e) => e.produto_id === (it as unknown as { produto_id: string }).produto_id);
      await expect(l.locator(".pxpv-ti__c--previsto .num")).toHaveText(qtd(enc ? enc.quantidade_original : it.quantidade));
    }
  }
});

test("rotas alternativas: Possível '—' (estimativa indisponível) em cada linha do produto único, nunca 0; aviso role=status", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.rotas);
  await expect(page.locator("[data-pv-linha] .pxpv-ti__c--possivel .num", { hasText: /^—$/ }).first()).toBeVisible();
  await expect(page.locator(".pxpv-ti__linha--total .pxpv-ti__c--possivel .num")).toHaveText("—");
  await expect(page.locator(".pxpv-ti__avisos [data-indicador-indisponivel]").first()).toHaveAttribute("role", "status");
  await expect(page.locator(".pxpv-ti__c--possivel .num", { hasText: /^0$/ })).toHaveCount(0);
});

test("encerrado: linha travada (sem editar/encerrar/excluir), meta original, ENCERRADO, dica de canceladas; excedente > 100%", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.atingivel);
  const enc = linha(page, "Sintético P — Encerrado");
  await expect(enc).toHaveAttribute("data-encerrado", "");
  await expect(enc.locator("button[title='Editar'], button[title='Excluir'], button[title^='Encerrar']")).toHaveCount(0);
  await expect(enc.locator(".pxpv-ti__c--previsto")).toContainText("5.000");
  await expect(enc.locator(".pxpv-ti__c--pct")).toContainText("ENCERRADO");
  await expect(enc).toHaveAttribute("title", /canceladas \(não é falta\)/);
  const simples = linha(page, "Sintético P — Simples");
  await expect(simples.locator(".pxpv-ti__c--pct")).toContainText("105,0%");
  await expect(simples.locator(".pxpv-ti__c--apontado")).toContainText("+1.500 acima");
  expect(await simples.locator(".stx-prev-bar-fill").evaluate((e) => (e as HTMLElement).style.width)).toBe("100%"); // barra para no limite
  await expect(page.locator(".pxpv-ti__fora")).toContainText("Sintético P — Fora da previsão");
});

test("legado (antes de 26/10): coluna Realizado (manual) + Apontado real diagnóstico; semana futura e vazia sem tabela", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.legado);
  await expect(page.locator(".pxpv-ti")).toHaveAttribute("data-metodologia", "legado");
  await expect(page.locator(".pxpv-ti__linha--cab .pxpv-ti__c--realizado")).toHaveText("Realizado");
  await expect(page.locator(".pxpv-ti__fora")).toContainText("Teve item realizado lançado essa semana");
  await expect(page.locator(".pxpv-ti__linha--total .pxpv-ti__c--realizado")).not.toBeEmpty();
  await irParaSemana(page, SEMANAS.vazia);
  await expect(page.locator(".pxpv-ti")).toHaveCount(0);
  await expect(page.getByText("Nenhum item lançado nessa semana ainda.")).toBeVisible();
  await page.locator(".px-week button[aria-label='Próxima semana']").click(); // semana futura sem previsão (28/12)
  await expect(page.locator(".px-week__label")).toContainText("28/12");
  await esperarEstavel(page);
  await expect(page.locator(".pxpv-ti")).toHaveCount(0);
  await expect(page.getByText("Nenhum item lançado nessa semana ainda.")).toBeVisible();
});

test("simulação: Previsto/Possível da linha seguem a quantidade simulada (selo SIMULADO); Valor continua o gravado; nada grava", async ({ page }) => {
  const escritas: string[] = [];
  page.on("request", (r: Request) => { if (/\/rest\/v1\//.test(r.url()) && r.method() !== "GET" && r.method() !== "HEAD") escritas.push(r.url()); });
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.naoAtingivel);
  const g = linha(page, "Sintético P — Gargalo");
  const valor0 = await g.locator(".pxpv-ti__c--valor").innerText();
  await entrarSimulacao(page);
  await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").fill("2000");
  await page.waitForTimeout(600);
  await expect(g.locator(".pxpv-ti__c--previsto .num")).toHaveText("2.000");
  await expect(page.locator(".pxpv-ti__linha--cab .pxpv-ti__c--previsto")).toContainText("simulado");
  await expect(page.locator(".pxpv-ti__linha--cab .pxpv-ti__c--valor")).toContainText("gravado");
  expect(await g.locator(".pxpv-ti__c--valor").innerText()).toBe(valor0);
  expect(escritas.filter((u) => !/\/rpc\/(?!upsert_|previsao_produto_|registrar_)/.test(u))).toEqual([]);
  await page.getByRole("button", { name: "Sair sem aplicar" }).click();
});

test("teclado: as ações de cada linha são botões alcançáveis por Tab; Enter em Editar abre o MESMO formulário com o item", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.atingivel);
  const simples = linha(page, "Sintético P — Simples");
  await simples.getByTitle(/^Encerrar este produto/).focus();
  await page.keyboard.press("Tab");
  await expect(simples.getByTitle("Editar")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Salvar alterações" })).toBeVisible();
  await expect(page.getByPlaceholder("Ex: 10").first()).toHaveValue("30000");
  await page.getByRole("button", { name: "Cancelar" }).first().click();
  await expect(page.getByRole("button", { name: "Salvar alterações" })).toHaveCount(0);
  // semântica de tabela: cabeçalhos de coluna e células
  await expect(page.getByRole("table", { name: /Itens da semana/ })).toBeVisible();
  await expect(page.locator(".pxpv-ti [role=columnheader]")).toHaveCount(10); // produto, detalhes, previsto, valor, possível, atingibilidade, apontado, falta, %, ações
});

async function abrirEm(browser: Browser, w: number, h: number) {
  const ctx = await browser.newContext({ storageState: estadoDe("admin"), viewport: { width: w, height: h }, locale: "pt-BR", timezoneId: "America/Sao_Paulo", hasTouch: w < 1024 });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
  await abrirPrevisao(p);
  await irParaSemana(p, SEMANAS.atingivel);
  return { ctx, p };
}

test("modos por largura: tabela (1920), compacta (1366 e 768), cartão (390); nada transborda", async ({ browser }) => {
  for (const [w, h, modo] of [[1920, 1080, "tabela"], [1366, 768, "compacta"], [768, 1024, "compacta"], [390, 844, "cartao"]] as const) {
    const { ctx, p } = await abrirEm(browser, w, h);
    const cab = p.locator(".pxpv-ti__linha--cab");
    const rot = p.locator("[data-pv-linha] .pxpv-ti__c--previsto .pxpv-ti__rot").first();
    if (modo === "cartao") { await expect(cab).toBeHidden(); await expect(rot).toBeVisible(); }
    else { await expect(cab).toBeVisible(); await expect(rot).toBeHidden(); }
    await expect(p.locator(".pxpv-ti__linha--cab .pxpv-ti__c--ating"))[modo === "tabela" ? "toBeVisible" : "toBeHidden"]();
    // a célula "Detalhes do item" do cabeçalho é só para leitor de tela (recortada de propósito)
    const transborda = await p.locator(".pxpv-ti").evaluate((t) => [...t.querySelectorAll(".pxpv-ti__c:not(.pxpv-ti__sr)")].filter((c) => c.scrollWidth > c.clientWidth + 1 && getComputedStyle(c).overflow !== "visible").map((c) => c.className).concat(t.scrollWidth > t.clientWidth + 1 ? [...t.querySelectorAll("*")].filter((e) => e.getBoundingClientRect().right > t.getBoundingClientRect().right + 1 && !e.closest(".pxpv-ti__sr")).map((e) => `excede: ${e.tagName}.${e.className} "${(e.textContent || "").slice(0, 30)}"`).slice(0, 5) : []));
    expect(transborda, `tabela transborda em ${w}px`).toEqual([]);
    expect(await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1), `rolagem horizontal em ${w}px`).toBe(true);
    await ctx.close();
  }
});

// ---------------------------------------------------------------- produto sem fluxo e gravações ---------------------------------
type Escrita = { metodo: string; caminho: string; corpo: unknown };
/** ids gerados (uid/uuid) e carimbos de tempo trocados por marcadores na ordem em que aparecem; o resto do corpo fica igual */
function normalizar(escritas: Escrita[]) {
  const mapa = new Map<string, string>();
  const ehId = (v: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(v) || /^[0-9a-z]{12,20}$/.test(v);
  const andar = (v: unknown): unknown => {
    if (typeof v === "string") {
      if (ehId(v) && /\d/.test(v)) { if (!mapa.has(v)) mapa.set(v, `<id${mapa.size + 1}>`); return mapa.get(v); }
      if (/^\d{4}-\d\d-\d\dT/.test(v)) return "<instante>";
      return v;
    }
    if (Array.isArray(v)) return v.map(andar);
    if (v && typeof v === "object") return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, andar(x)]));
    return v;
  };
  return escritas.map((e) => ({ ...e, caminho: e.caminho.replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (m) => String(andar(m))), corpo: andar(e.corpo) }));
}

test.describe("gravações (semana vazia 21/12, dados restaurados ao final)", () => {
  test.describe.configure({ mode: "serial" });
  test.afterAll(() => restaurarDados());

  test("produto sem fluxo: o formulário avisa; o item entra na tabela sem quebrar (sem máquinas)", async ({ page }) => {
    const [ref] = await rest<{ id: string }[]>("produtos?nome=eq.Sint%C3%A9tico%20P%20%E2%80%94%20Simples&select=id,valor_unitario");
    expect(ref).toBeTruthy();
    const novo = await rest<{ id: string }[]>("produtos", { method: "POST", headers: { prefer: "return=representation" }, body: JSON.stringify({ nome: "Sintético P — Sem fluxo", referencia: "SP-SEMFLUXO", valor_unitario: 1.5, ativo: true }) });
    expect(novo?.[0]?.id, JSON.stringify(novo)).toBeTruthy();
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.vazia);
    await page.getByRole("button", { name: "+ Novo item" }).first().click();
    const sel = page.locator("select").filter({ has: page.locator("option", { hasText: "Selecione um produto…" }) }).first();
    await sel.selectOption((await sel.locator("option", { hasText: "Sintético P — Sem fluxo" }).getAttribute("value"))!);
    await expect(page.getByText(/Esse produto não tem fluxo de produção cadastrado/)).toBeVisible();
    await page.getByPlaceholder("Ex: 10").first().fill("700");
    await page.getByRole("button", { name: "Adicionar item" }).click();
    await expect(page.getByRole("button", { name: "Adicionar item" })).toHaveCount(0, { timeout: 30_000 });
    await esperarEstavel(page);
    const l = linha(page, "Sintético P — Sem fluxo");
    await expect(l.locator(".pxpv-ti__c--previsto")).toContainText("700");
    await expect(l.locator(".pxpv-ti__c--valor")).toContainText("R$");
    await expect(l.getByTitle("Excluir")).toBeVisible();
  });

  /**
   * GRAVAÇÕES IDÊNTICAS À BASE: o mesmo roteiro (criar, editar quantidade e máquina, encerrar com motivo, criar outro, excluir) roda
   * contra o código de base 635c457 (E2E_GRAVAR_GRAVACOES=1, grava a régua UMA vez; nunca sobrescreve) e contra a tabela integrada;
   * os corpos das escritas (RPC/REST) são comparados depois de trocar ids gerados e carimbos por marcadores.
   */
  test("gravações idênticas às da base (criar, editar, encerrar, excluir)", async ({ page }) => {
    restaurarDados();
    const arq = path.join(process.env.E2E_PASTA_TABELA || path.join(__dirname, "referencia-tabela"), "gravacoes-base.json");
    const escritas: Escrita[] = [];
    page.on("request", (r) => {
      const u = r.url();
      if (!/\/rest\/v1\//.test(u) || r.method() === "GET" || r.method() === "HEAD") return;
      let corpo: unknown = r.postData();
      try { corpo = JSON.parse(String(corpo)); } catch { /* texto */ }
      escritas.push({ metodo: r.method(), caminho: u.replace(/^https?:\/\/[^/]+/, ""), corpo });
    });
    const linhaOuEntrada = (nome: string) => page.locator(":is(.stx-entry, [data-pv-linha])", { hasText: nome }).first();
    async function novo(produto: string, q: string) {
      await page.getByRole("button", { name: "+ Novo item" }).first().click();
      const sel = page.locator("select").filter({ has: page.locator("option", { hasText: "Selecione um produto…" }) }).first();
      await sel.selectOption((await sel.locator("option", { hasText: produto }).getAttribute("value"))!);
      await page.getByPlaceholder("Ex: 10").first().fill(q);
      await page.getByRole("button", { name: "Adicionar item" }).click();
      await expect(page.getByRole("button", { name: "Adicionar item" })).toHaveCount(0, { timeout: 30_000 });
      await esperarEstavel(page);
    }
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.vazia);
    await novo("Sintético P — Simples", "1000");
    await linhaOuEntrada("Sintético P — Simples").getByTitle("Editar").click();
    await page.getByPlaceholder("Ex: 10").first().fill("1500");
    await page.locator(".stx-maquina-chip input[type=checkbox]:not(:disabled)").first().click();
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("button", { name: "Salvar alterações" })).toHaveCount(0, { timeout: 30_000 });
    await esperarEstavel(page);
    page.once("dialog", (d) => { d.accept(); page.once("dialog", (d2) => d2.accept("motivo e2e tabela")); });
    await linhaOuEntrada("Sintético P — Simples").getByTitle(/^Encerrar este produto/).click();
    await esperarEstavel(page);
    await novo("Sintético P — Gargalo", "300");
    await linhaOuEntrada("Sintético P — Gargalo").getByTitle("Excluir").click();
    await page.locator("[data-f9-confirmar]").click(); // Fase 9 (G1): confirmação pretendida; mesma gravação
    await esperarEstavel(page);
    const norm = normalizar(escritas);
    expect(norm.length).toBeGreaterThanOrEqual(5);
    if (process.env.E2E_GRAVAR_GRAVACOES === "1") {
      expect(fs.existsSync(arq), `${arq} já existe: a régua não é regravada`).toBe(false);
      fs.writeFileSync(arq, JSON.stringify(norm, null, 2));
      return;
    }
    // compara só as ESCRITAS (as leituras via RPC POST — apontado real, WIP, cutover — variam em número/ordem com a carga) e numera de novo
    // os ids, inclusive os usados como CHAVE (etapa em maquinas_por_etapa), que mudam a cada restauração dos dados sintéticos
    const escrita = (e: Escrita) => !/\/rpc\//.test(e.caminho) || /\/rpc\/(upsert_|previsao_produto_|registrar_)/.test(e.caminho);
    const canon = (l: Escrita[]) => {
      const m = new Map<string, string>();
      const id = (s: string) => /^<id\d+>$/.test(s) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(s) ? (m.get(s) ?? (m.set(s, `<k${m.size + 1}>`), m.get(s)!)) : s;
      const andar = (v: unknown): unknown => typeof v === "string" ? id(v) : Array.isArray(v) ? v.map(andar) : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [id(k), andar(x)])) : v;
      return l.filter(escrita).map((e) => andar(e));
    };
    const ref = canon(JSON.parse(fs.readFileSync(arq, "utf8")));
    expect(ref.length, "régua com as escritas (4 upsert + 1 encerrar)").toBe(5);
    expect(canon(norm)).toEqual(ref);
  });
});
