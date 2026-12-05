// DEPOIS (Fase 5): a tela redesenhada mostra EXATAMENTE o mesmo conteúdo da referência ANTES (mesmos textos, números e ordem dentro
// de cada bloco), grava o mesmo no banco, simula sem gravar, exporta o PDF e respeita as permissões.
// Diferenças só de apresentação, normalizadas e documentadas: ver normalizarApresentacao/ORDEM_NOVA (comum.ts) e docs fase5/previsao.md.
import fs from "node:fs";
import path from "node:path";
import type { Page, Request } from "@playwright/test";
import {
  test, expect, abrirPrevisao, irParaSemana, extrairConteudo, estadoDe, PASTA_REF, SEMANAS, rest, semRuidoHistorico,
  normalizarApresentacao, ordemEsperada, restaurarDados, esperarEstavel, extrairLinhasPorProduto, MODO_TABELA, type Conteudo, type LinhasPorProduto,
} from "./comum";
import { CENARIOS, entrarSimulacao } from "./cenarios";

test.use({ storageState: estadoDe("admin") });

const ref = (nome: string) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, `${nome}.json`), "utf8")) as Conteudo & { extras?: Record<string, string[]> };
const comparavel = (c: Conteudo) => normalizarApresentacao(semRuidoHistorico(c));

// Tabela integrada (04/12): régua POR PRODUTO gravada uma vez no código de base 635c457 (antes-tabela.e2e.ts, pasta fora do Git)
const PASTA_TABELA = process.env.E2E_PASTA_TABELA || path.join(__dirname, "referencia-tabela");
const refTabela = (nome: string) => JSON.parse(fs.readFileSync(path.join(PASTA_TABELA, `${nome}.json`), "utf8")) as { porProduto: LinhasPorProduto };
const ordenado = (l: string[]) => [...l].sort();
function tirarUma(lista: string[], t: string) { const i = lista.indexOf(t); if (i >= 0) lista.splice(i, 1); }
/**
 * Conteúdo da lista "Itens previstos" + tabela de andamento (base) × tabela integrada (nova):
 *  1. por produto: os tokens da linha integrada = tokens da entrada da lista + tokens da linha de andamento (sem o nome repetido);
 *  2. mesma ordem dos produtos; mesmo "Produzido fora da previsão";
 *  3. o bloco inteiro como multiconjunto: itens + andamento da referência da integração, menos o título repetido "Itens previstos" da
 *     tabela de andamento e o nome repetido em cada linha de andamento (agora uma linha só por produto).
 */
async function conferirTabelaIntegrada(page: Page, nome: string, antes: Conteudo, depois: Conteudo) {
  const base = refTabela(nome).porProduto;
  const agora = await extrairLinhasPorProduto(page);
  expect.soft(agora.ordem, "mesma ordem dos produtos").toEqual(base.ordem);
  expect.soft(agora.linhas, "conteúdo por produto").toEqual(base.linhas);
  expect.soft(agora.fora, "produzido fora da previsão").toEqual(base.fora);
  const esperado = [...(antes.blocos.itens || []), ...(antes.blocos.andamento || [])];
  if (antes.blocos.andamento) { tirarUma(esperado, "Itens previstos"); for (const n of base.ordem) tirarUma(esperado, n); }
  expect.soft(ordenado(depois.blocos.itens || []), "bloco itens (multiconjunto)").toEqual(ordenado(esperado));
}

/** Escrita no banco = POST/PATCH/PUT/DELETE em tabela, ou RPC de gravação (upsert_*, previsao_produto_* (encerrar/reabrir), registrar_*). */
const ehEscrita = (r: Request) => {
  const u = r.url();
  if (!/\/rest\/v1\//.test(u)) return false;
  if (r.method() === "GET" || r.method() === "HEAD") return false;
  if (/\/rpc\//.test(u)) return /\/rpc\/(upsert_|previsao_produto_|registrar_)/.test(u);
  return true;
};
const vigiarEscritas = (p: Page) => { const w: string[] = []; p.on("request", (r) => { if (ehEscrita(r)) w.push(`${r.method()} ${r.url().split("?")[0]}`); }); return w; };

// ---------------------------------------------------------------- conteúdo idêntico à referência ----------------------------------
for (const c of CENARIOS) {
  test(`conteúdo igual ao ANTES — ${c.nome}`, async ({ browser }) => {
    const ctx = await browser.newContext({ storageState: estadoDe(c.perfil), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    const page = await ctx.newPage();
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
    await page.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
    const escritas = vigiarEscritas(page);
    await abrirPrevisao(page);
    await irParaSemana(page, c.semana);
    if (c.acoes) await c.acoes(page);
    const depois = comparavel(await extrairConteudo(page));
    const antes = comparavel(ref(c.nome));
    expect(depois.ordem, "mesmos blocos, agrupados por domínio").toEqual(ordemEsperada(antes.ordem));
    // soft (integração 03/12): compara TODOS os blocos e lista cada diferença, em vez de parar no primeiro
    for (const b of antes.ordem) {
      if (MODO_TABELA && (b === "itens" || b === "andamento")) continue; // conferidos por produto, abaixo
      expect.soft(depois.blocos[b], `bloco ${b}`).toEqual(antes.blocos[b]);
    }
    if (MODO_TABELA) await conferirTabelaIntegrada(page, c.nome, antes, depois);
    if (c.extras) expect(await c.extras(page)).toEqual(ref(c.nome).extras);
    expect(escritas, "abrir e navegar não grava nada").toEqual([]);
    await ctx.close();
  });
}

test("perfil sem a permissão Previsão: mesma mensagem; erro de carga: mesma mensagem e role=alert", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: estadoDe("usuario1"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await ctx.newPage();
  await p.goto("/previsao");
  await expect(p.getByText(fs.readFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), "utf8"))).toBeVisible({ timeout: 90_000 });
  await ctx.close();
  const ctx2 = await browser.newContext({ storageState: estadoDe("admin"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p2 = await ctx2.newPage();
  await p2.route(/\/rest\/v1\/maquinas/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "falha simulada" }) }));
  await abrirPrevisao(p2);
  const d = comparavel(await extrairConteudo(p2));
  const a = comparavel(ref("admin-erro-carga"));
  expect(d.ordem).toEqual(ordemEsperada(a.ordem));
  for (const b of a.ordem) if (!(MODO_TABELA && (b === "itens" || b === "andamento"))) expect(d.blocos[b], `bloco ${b}`).toEqual(a.blocos[b]);
  if (MODO_TABELA) { // sem régua por produto para este caso: o bloco inteiro como multiconjunto (nome repetido = produtos da tabela)
    const esperado = [...(a.blocos.itens || []), ...(a.blocos.andamento || [])];
    if (a.blocos.andamento) { tirarUma(esperado, "Itens previstos"); for (const n of (await extrairLinhasPorProduto(p2)).ordem) tirarUma(esperado, n); }
    expect(ordenado(d.blocos.itens || [])).toEqual(ordenado(esperado));
  }
  expect(await p2.locator("[data-pv=erros] [role=alert]").count()).toBeGreaterThan(0);
  await ctx2.close();
});

test("rotas alternativas: indicador indisponível é role=status e o Possível nunca vira 0", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.rotas);
  const ind = page.locator("[data-pv=painel] [data-indicador-indisponivel]");
  await expect(ind.first()).toHaveAttribute("role", "status");
  await expect(page.locator("[data-pv=painel] :is(.pxpv-painel__dom, .pxpv-kpi)[data-dominio=capacidade] .pxpv-leitura__v")).toHaveText("—");
  await expect(page.locator("[data-pv=painel]")).toContainText("estimativa indisponível");
  // a régua de capacidade não mostra percentual inventado: sem valor quando o Possível é desconhecido
  await expect(page.locator("[data-pv=painel] .pxpv-leitura__v", { hasText: /^0$/ })).toHaveCount(0);
});

test("perfil sem Financeiro: nenhum valor em R$ na tela", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: estadoDe("previsao"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
  await abrirPrevisao(p);
  await irParaSemana(p, SEMANAS.atingivel);
  const antes = ref("previsao-sem-financeiro-atingivel");
  const tinhaRS = Object.values(antes.blocos).flat().some((t) => /R\$/.test(t!));
  const temRS = /R\$/.test(await p.locator(".pxpv-root").innerText());
  expect(temRS).toBe(tinhaRS);
  await ctx.close();
});

// ---------------------------------------------------------------- gravação e persistência ------------------------------------------
test.describe("gravação (semana vazia 21/12, dados restaurados ao final)", () => {
  test.describe.configure({ mode: "serial" });
  test.afterAll(() => restaurarDados());

  const SEM = "2026-12-21";
  type Prev = { id: string; previsao_itens: { id: string; produto_nome: string; quantidade: number; tipo: string; previsao_item_maquinas: { maquina_id: string }[] }[];
    previsao_dias_produtivos: { dia: string; ativo: boolean }[]; previsao_equipe_semana: { funcionario_id: string; produtivo: boolean }[];
    previsao_encerramentos: { motivo: string | null; quantidade_original: number }[] };
  const ler = async () => (await rest<Prev[]>(`previsoes?semana_inicio=eq.${SEM}&select=id,previsao_itens(id,produto_nome,quantidade,tipo,previsao_item_maquinas(maquina_id)),previsao_dias_produtivos(dia,ativo),previsao_equipe_semana(funcionario_id,produtivo),previsao_encerramentos(motivo,quantidade_original)`))[0];
  const itensPrevistos = async () => ((await ler())?.previsao_itens || []).filter((i) => i.tipo === "previsto");
  const painelItens = (p: Page) => p.locator(".stx-panel", { has: p.locator(".stx-panel-title", { hasText: /^Itens previstos$/ }) }).first();

  async function novoItem(p: Page, produto: string, qtd: string) {
    await p.getByRole("button", { name: "+ Novo item" }).first().click();
    const sel = p.locator("select").filter({ has: p.locator("option", { hasText: "Selecione um produto…" }) }).first();
    await sel.selectOption((await sel.locator("option", { hasText: produto }).getAttribute("value"))!);
    await p.getByPlaceholder("Ex: 10").first().fill(qtd);
    await p.getByRole("button", { name: "Adicionar item" }).click();
    await expect(p.getByRole("button", { name: "Adicionar item" })).toHaveCount(0, { timeout: 30_000 });
    await esperarEstavel(p);
  }

  test("criar, editar (quantidade e máquinas), encerrar e excluir item", async ({ page }) => {
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.vazia);
    await novoItem(page, "Sintético P — Simples", "1000");
    await expect.poll(async () => (await itensPrevistos()).map((i) => [i.produto_nome, i.quantidade])).toEqual([["Sintético P — Simples", 1000]]);
    const maqAntes = (await itensPrevistos())[0].previsao_item_maquinas.length;

    // editar: quantidade 1500 e alternar uma máquina da etapa
    await painelItens(page).locator(":is(.stx-entry, [data-pv-linha])", { hasText: "Sintético P — Simples" }).getByTitle("Editar").click();
    await page.getByPlaceholder("Ex: 10").first().fill("1500");
    const chips = page.locator(".stx-maquina-chip input[type=checkbox]:not(:disabled)");
    const estado0 = await chips.first().isChecked();
    await chips.first().click();
    await page.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(page.getByRole("button", { name: "Salvar alterações" })).toHaveCount(0, { timeout: 30_000 });
    await expect.poll(async () => (await itensPrevistos())[0].quantidade).toBe(1500);
    await expect.poll(async () => (await itensPrevistos())[0].previsao_item_maquinas.length).toBe(maqAntes + (estado0 ? -1 : 1));

    // encerrar: confirmação nativa + motivo (mesmo fluxo de antes)
    page.once("dialog", (d) => { expect(d.type()).toBe("confirm"); d.accept(); page.once("dialog", (d2) => { expect(d2.type()).toBe("prompt"); d2.accept("motivo e2e fase5"); }); });
    await painelItens(page).locator(":is(.stx-entry, [data-pv-linha])", { hasText: "Sintético P — Simples" }).getByTitle(/^Encerrar este produto/).click();
    await expect.poll(async () => (await ler()).previsao_encerramentos.map((e) => [e.motivo, e.quantidade_original])).toEqual([["motivo e2e fase5", 1500]]);
    await esperarEstavel(page);

    // excluir: outro item, criado e removido
    await novoItem(page, "Sintético P — Gargalo", "300");
    await expect.poll(async () => (await itensPrevistos()).length).toBe(2);
    await painelItens(page).locator(":is(.stx-entry, [data-pv-linha])", { hasText: "Sintético P — Gargalo" }).getByTitle("Excluir").click();
    await page.locator("[data-f9-confirmar]").click(); // Fase 9 (G1): confirmação pretendida; mesma gravação
    await expect.poll(async () => (await itensPrevistos()).map((i) => i.produto_nome)).toEqual(["Sintético P — Simples"]);
  });

  test("dias trabalhados e equipe produtiva gravam", async ({ page }) => {
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.vazia);
    const sexta = page.locator("label", { hasText: "Sexta 25/12" }).locator("input[type=checkbox]");
    const antes = await sexta.isChecked();
    await sexta.click();
    await expect.poll(async () => ((await ler()).previsao_dias_produtivos.find((d) => d.dia === "2026-12-25")?.ativo ?? false)).toBe(!antes);
    await esperarEstavel(page);

    await page.getByRole("button", { name: /Equipe produtiva da semana/ }).click();
    await page.getByRole("button", { name: "Limpar seleção" }).click();
    await expect.poll(async () => (await ler()).previsao_equipe_semana.filter((m) => m.produtivo).length).toBe(0);
    await esperarEstavel(page);
    await page.getByRole("button", { name: "Marcar todos" }).click();
    await expect.poll(async () => (await ler()).previsao_equipe_semana.filter((m) => m.produtivo).length).toBeGreaterThan(0);
  });

  test("meta de faturamento é só cálculo na tela: muda o valor sem gravar", async ({ page }) => {
    const escritas = vigiarEscritas(page);
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.vazia);
    const meta = page.locator("[data-pv=meta]");
    const v0 = await meta.locator(".stx-destaque-value").first().innerText();
    await page.getByLabel(/Margem de lucro líquido desejada/).fill("30");
    await expect(meta.locator(".stx-destaque-value").first()).not.toHaveText(v0);
    expect(escritas).toEqual([]);
  });
});

// ---------------------------------------------------------------- simulação ------------------------------------------------------
test.describe("simulação (semana 14/12, dados restaurados ao final)", () => {
  test.afterAll(() => restaurarDados());
  const qtdGargalo = async () => {
    const r = await rest<{ previsao_itens: { produto_nome: string; quantidade: number; tipo: string }[] }[]>("previsoes?semana_inicio=eq.2026-12-14&select=previsao_itens(produto_nome,quantidade,tipo)");
    return r[0].previsao_itens.find((i) => i.tipo === "previsto" && i.produto_nome === "Sintético P — Gargalo")!.quantidade;
  };

  test("sair sem aplicar não grava; aplicar grava só no clique", async ({ page }) => {
    const escritas = vigiarEscritas(page);
    await abrirPrevisao(page);
    await irParaSemana(page, SEMANAS.naoAtingivel);
    const q0 = await qtdGargalo();
    await entrarSimulacao(page);
    await expect(page.locator("[data-pv=simulacao]")).toHaveAttribute("role", "region");
    await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").fill("2000");
    await page.waitForTimeout(800);
    expect(escritas).toEqual([]);
    await page.getByRole("button", { name: "Sair sem aplicar" }).click();
    await esperarEstavel(page);
    expect(escritas).toEqual([]);
    expect(await qtdGargalo()).toBe(q0);

    await entrarSimulacao(page);
    await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").fill("2000");
    await page.waitForTimeout(500);
    expect(escritas).toEqual([]);
    // refino (Fase 5b): o estado da faixa diz que é simulação; recalcular (nova quantidade) e "Ajustar para capacidade" dentro da
    // simulação mudam só a quantidade simulada — o banco continua com a quantidade gravada até o clique em "Aplicar simulação"
    await expect(page.locator(".pxpv-estado")).toHaveText(/Simulação · não gravada/);
    await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").fill("90000");
    await page.waitForTimeout(500);
    const exp = page.locator(".stx-prev-status button.stx-status-header", { hasText: "Expandir" });
    if (await exp.count()) await exp.first().click();
    await page.getByRole("button", { name: "AJUSTAR PARA CAPACIDADE" }).click();
    await page.locator(".stx-modal-card").getByRole("button", { name: /Aplicar|Ajustar|Confirmar/ }).last().click();
    await page.waitForTimeout(500);
    const ajustada = await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").inputValue();
    expect(Number(ajustada)).toBeLessThan(90000); // o ajuste agiu sobre a simulação…
    expect(escritas).toEqual([]); // …sem nenhuma gravação
    expect(await qtdGargalo()).toBe(q0); // conferido no banco
    await page.getByLabel("Quantidade simulada de Sintético P — Gargalo").fill("2000");
    await page.waitForTimeout(500);
    expect(await qtdGargalo()).toBe(q0);
    page.on("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Aplicar simulação" }).click();
    await expect.poll(qtdGargalo, { timeout: 30_000 }).toBe(2000);
    expect(escritas.length).toBeGreaterThan(0);
    await expect(page.locator(".pxpv-estado")).toHaveText(/Dados gravados/);
  });
});

// ---------------------------------------------------------------- PDF e navegação ---------------------------------------------------
test("Exportar PDF baixa a programação da semana (mesmo gerador)", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.atingivel);
  const [dl] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Exportar PDF" }).click()]);
  const arq = await dl.path();
  const html = fs.readFileSync(arq!, "utf8");
  expect(dl.suggestedFilename()).toMatch(/2026-12-07/);
  expect(html).toContain("Sintético P — Simples");
});

test("seletor de semana: botões com nome acessível; histórico navega por teclado", async ({ page }) => {
  await abrirPrevisao(page);
  await expect(page.getByRole("button", { name: "Semana anterior" })).toBeVisible();
  await page.getByRole("button", { name: "Próxima semana" }).click();
  await expect(page.locator(".px-week__label")).toHaveText(SEMANAS.atingivel);
  const linha = page.locator("[data-pv=historico] .stx-hist-row[role=button]", { hasText: "30/11 a 06/12/2026" });
  await linha.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".px-week__label")).toHaveText(SEMANAS.rotas);
  await expect(page.locator("[data-pv=historico] [aria-current]")).toContainText("30/11 a 06/12/2026");
});
