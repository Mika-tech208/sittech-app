// ESTADO da tela (conteúdo), igual ANTES (988cc99) e DEPOIS (redesign): mesmos dados, dia, semana e perfil.
// Antes (E2E_PREFIXO=antes): grava referencia/estado-*.json. Depois: compara com a referência — nenhuma referência é regravada.
import path from "node:path";
import { test, expect, novaPagina, abrirEscala, estadoCompleto, extrair, salvarJson, lerJson, PREFIXO, PASTA_REF, psql, psqlArquivo, type EstadoEscala } from "./comum";

// Refino (Fase 7): E2E_GRAVAR_REF=1 grava o retrato da tela NOVA numa pasta de referência À PARTE (E2E_PASTA_REF ≠ referencia/),
// para comparar tip × refino. A referência original (antes, 988cc99) nunca é regravada por este caminho.
const GRAVAR_REF_A_PARTE = !!process.env.E2E_GRAVAR_REF && path.resolve(PASTA_REF) !== path.resolve(__dirname, "referencia");

test.describe.configure({ mode: "serial" });

function registrar(nome: string, estado: unknown) {
  if (PREFIXO === "antes" || GRAVAR_REF_A_PARTE) salvarJson(nome, estado);
  else expect(estado, `conteúdo idêntico à referência ${nome}`).toEqual(lerJson(nome));
}

for (const perfil of ["admin", "escala"] as const) {
  test(`estado completo (5 semanas × dias) — ${perfil} — cenário PROD (modo manual, plano futuro)`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, perfil);
    await abrirEscala(page);
    const e = await estadoCompleto(page);
    expect(e["30-11"].linhas.length).toBe(16);
    expect(e["07-12"].linhas.length).toBe(25);
    expect(e["14-12"].linhas.length).toBe(50);
    registrar(`estado-${perfil}-prod.json`, e);
    // nenhum dado financeiro para quem não tem Financeiro (a tela da Escala não tem R$; a moldura também não pode mostrar)
    if (perfil === "escala") expect(await page.locator("body").innerText()).not.toMatch(/R\$/);
    await ctx.close();
  });
}

test("sem permissão: acesso negado (mesmo texto)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "semperm");
  await page.goto("/escala-producao");
  await page.waitForTimeout(4000);
  const texto = (await page.locator(".stx-content-wrapper, main").first().innerText()).replace(/\s+/g, " ").trim();
  expect(texto).not.toMatch(/R\$/);
  expect(await page.getByRole("button", { name: /GERAR PDF|Gerar escala|Regerar/ }).count()).toBe(0);
  registrar("estado-semperm.json", { texto });
  await ctx.close();
});

test("cenário LEGADO (grade clicável): estado completo — admin", async ({ browser }) => {
  psqlArquivo("cenario-legado.sql");
  try {
    const { ctx, page } = await novaPagina(browser, "admin");
    await abrirEscala(page);
    const e = await estadoCompleto(page);
    expect(e["30-11"].linhas[0].celulas.some((c) => c.clicavel)).toBe(true);
    registrar("estado-admin-legado.json", e);
    await ctx.close();
  } finally { psqlArquivo("restaurar-cenario.sql"); }
});

test("cenário FECHAMENTO ATIVO (liberado × estimado, selo): semana 30/11 — admin", async ({ browser }) => {
  psqlArquivo("cenario-fechamento-ativo.sql");
  try {
    const { ctx, page } = await novaPagina(browser, "admin");
    await abrirEscala(page);
    const e: EstadoEscala = await extrair(page);
    expect(e.colunas.filter((c) => c.selo).length).toBe(3); // T1–T3 aguardando fechamento; M1–M3 liberados (transição)
    registrar("estado-admin-fechamento-ativo.json", e);
    await ctx.close();
  } finally { psqlArquivo("restaurar-cenario.sql"); }
});

test("cenário AVISOS (fila pendente, com erro e esgotada) — admin", async ({ browser }) => {
  psqlArquivo("cenario-avisos.sql");
  try {
    const { ctx, page } = await novaPagina(browser, "admin");
    // o processamento automático ao abrir a tela consumiria a fila: bloqueado SÓ para ler os avisos
    await page.route("**/api/escala/processar", (r) => r.fulfill({ status: 200, body: "{}" }));
    await abrirEscala(page);
    const e = await extrair(page);
    expect(e.avisos.length).toBeGreaterThanOrEqual(3);
    registrar("estado-admin-avisos.json", e);
    await ctx.close();
  } finally { psql("delete from escala_producao_eventos where criado_em = '2026-12-01 10:10-03'"); }
});

test("estados vazio / carregando / erro — admin", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  // carregando: a leitura da escala fica pendurada
  let soltar: () => void = () => undefined;
  await page.route("**/rest/v1/escala_producao_dias*", async (r) => { await new Promise<void>((ok) => { soltar = ok; }); await r.continue(); });
  await page.goto("/escala-producao");
  await expect(page.getByText("Carregando…", { exact: true })).toBeVisible({ timeout: 90_000 });
  const carregando = await extrair(page);
  soltar();
  await page.unroute("**/rest/v1/escala_producao_dias*");
  // erro: a leitura das alocações falha
  await page.route("**/rest/v1/escala_producao_alocacoes*", (r) => r.fulfill({ status: 500, body: '{"message":"falha sintética"}' }));
  await page.reload();
  await expect(page.getByText("Não foi possível carregar as alocações.").first()).toBeVisible({ timeout: 90_000 });
  const erro = await extrair(page);
  registrar("estado-admin-carregando-erro.json", { carregando: { vazio: carregando.vazio, titulo: carregando.titulo }, erro: { avisos: erro.avisos, vazio: erro.vazio } });
  await ctx.close();
});
