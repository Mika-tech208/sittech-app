// Retrato da tela (ANTES na 988cc99 e DEPOIS no redesign) — mesmo extrator, gravado em retratos/<rotulo>/. Só LÊ o banco.
import { test, expect, recriarBanco, novaPagina, abrirPainel, abrirRealizados, irParaPeriodo, retratoPainel, retratoModal, retratoRealizados, gravarRetrato, type PerfilId } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

const tile = (p: Page, nome: string) => p.locator(".stx-ap-tile").filter({ has: p.locator(".stx-ap-tile-nome", { hasText: new RegExp(`^${nome.replace(/[()]/g, "\\$&")}$`) }) });

for (const n of [30, 50, 22] as const) {
  test(`grade com ${n} máquinas — admin, período atual (01/12 M2)`, async ({ browser }) => {
    await recriarBanco(n);
    const { ctx, page } = await novaPagina(browser, "admin");
    await abrirPainel(page);
    const r = await retratoPainel(page);
    expect(r.maquinas.length).toBe(n);
    gravarRetrato(`painel-${n}-admin`, r);
    await ctx.close();
  });
}

// (banco com 22 máquinas a partir daqui)
for (const perfil of ["supervisao", "supervisao_fech", "operador", "sem_permissao"] as PerfilId[]) {
  test(`painel e Apontamentos realizados — perfil ${perfil}`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, perfil);
    await page.goto("/producao-real");
    await page.waitForTimeout(perfil === "sem_permissao" ? 6000 : 0);
    if (perfil !== "sem_permissao") await abrirPainel(page);
    gravarRetrato(`painel-22-${perfil}`, perfil === "sem_permissao" ? { texto: (await page.locator(".stx-content-wrapper, .stx-layout").first().innerText()).replace(/\s+/g, " ").trim().slice(-300) } : await retratoPainel(page));
    await page.goto("/producao-real/apontamentos");
    await page.waitForTimeout(perfil === "sem_permissao" || perfil === "operador" ? 6000 : 0);
    if (perfil === "sem_permissao" || perfil === "operador") {
      gravarRetrato(`realizados-${perfil}`, { texto: (await page.locator(".stx-layout").first().innerText()).replace(/\s+/g, " ").trim().slice(-300) });
    } else {
      await abrirRealizados(page);
      gravarRetrato(`realizados-${perfil}`, await retratoRealizados(page));
    }
    await ctx.close();
  });
}

test("retroativo: 01/12 M1 (4 pendentes) e 30/11 T1 (todas fechadas)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirPainel(page);
  await page.getByRole("button", { name: "Outro período" }).click();
  gravarRetrato("modal-outro-periodo", await retratoModal(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  await irParaPeriodo(page, "M1 · 07:12–08:48");
  gravarRetrato("painel-retro-0112-m1", await retratoPainel(page));
  await page.getByRole("button", { name: "Voltar para período atual" }).click();
  await page.waitForTimeout(800);
  await irParaPeriodo(page, "T1 · 13:00–14:20", "30/11/2026");
  gravarRetrato("painel-retro-3011-t1", await retratoPainel(page));
  await ctx.close();
});

test("formulários e modais (sem gravar nada)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirPainel(page);
  // pendente → escolha → registrar produção
  await tile(page, "Rosqueadeira 7").click();
  gravarRetrato("modal-escolha", await retratoModal(page));
  await page.getByRole("button", { name: "Registrar produção" }).click();
  await expect(page.locator(".stx-ap-select").first().locator("option").nth(1)).toBeAttached();
  await page.waitForTimeout(600);
  gravarRetrato("modal-apontamento", await retratoModal(page));
  await abrirPainel(page);
  await tile(page, "Rosqueadeira 7").click();
  await page.getByRole("button", { name: "Sem produção neste período" }).click();
  await page.waitForTimeout(400);
  gravarRetrato("modal-sem-producao", await retratoModal(page));
  // apontada → resumo
  await abrirPainel(page);
  await tile(page, "Embalagem 17B").click();
  await expect(page.getByRole("button", { name: "Editar apontamento" })).toBeVisible();
  await page.waitForTimeout(600);
  gravarRetrato("modal-resumo-apontada", await retratoModal(page));
  await page.getByRole("button", { name: "Editar apontamento" }).click();
  await page.waitForTimeout(600);
  gravarRetrato("modal-resumo-editar", await retratoModal(page));
  // sem produção → resumo
  await abrirPainel(page);
  await tile(page, "Montagem 20").click();
  await page.waitForTimeout(1200);
  gravarRetrato("modal-resumo-sem-producao", await retratoModal(page));
  // 2 lançamentos → escolha do lançamento
  await abrirPainel(page);
  await tile(page, "Etiquetadora 15").click();
  await expect(page.getByText("lançamentos neste período")).toBeVisible();
  gravarRetrato("modal-escolher-lancamento", await retratoModal(page));
  // ocorrência: abrir e encerrar
  await abrirPainel(page);
  await page.getByRole("button", { name: "Informar máquina parada" }).click();
  await page.waitForTimeout(800);
  gravarRetrato("modal-abrir-ocorrencia", await retratoModal(page));
  await abrirPainel(page);
  await tile(page, "Parafusadeira 11").getByRole("button", { name: "Parada agora" }).click();
  await page.waitForTimeout(600);
  gravarRetrato("modal-encerrar-ocorrencia", await retratoModal(page));
  // adicionar apontamento (modo manual) e regularização
  await abrirPainel(page);
  await page.getByRole("button", { name: "+ ADICIONAR APONTAMENTO" }).click();
  gravarRetrato("modal-adicionar", await retratoModal(page));
  await abrirPainel(page);
  await page.getByRole("button", { name: "REGULARIZAR APONTAMENTOS ANTERIORES" }).first().click();
  await page.waitForTimeout(2500);
  gravarRetrato("modal-regularizacao", await retratoModal(page));
  // Apontamentos realizados (admin) e filtros
  await abrirRealizados(page);
  gravarRetrato("realizados-admin", await retratoRealizados(page));
  await page.getByRole("button", { name: "Filtros" }).click();
  gravarRetrato("realizados-filtros", await page.locator(".stx-apr-filtros-panel").evaluate((r) => ({
    rotulos: [...r.querySelectorAll(".stx-ap-field-label")].map((e) => e.textContent?.trim()),
    selects: [...r.querySelectorAll("select")].map((s) => [...s.querySelectorAll("option")].map((o) => o.textContent?.trim())),
    botoes: [...r.querySelectorAll("button")].map((b) => b.textContent?.trim()),
  })));
  await ctx.close();
});

test("operador: nenhum preço chega pela rede (painel, realizados e resumo)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "operador");
  const corpos: { url: string; corpo: string }[] = [];
  page.on("response", async (r) => {
    if (!r.url().includes("/rest/v1/")) return;
    try { corpos.push({ url: r.url().replace(/^https?:\/\/[^/]+/, ""), corpo: await r.text() }); } catch { /* */ }
  });
  await abrirPainel(page);
  await tile(page, "Embalagem 17B").click();
  await page.waitForTimeout(2000);
  const comPreco = corpos.filter((c) => /"(valor_unitario[a-z_]*|preco[a-z_]*|preco_venda[a-z_]*)"\s*:\s*(?!null)/.test(c.corpo)).map((c) => c.url);
  gravarRetrato("rede-operador", { respostas: corpos.length, comPreco });
  expect(comPreco, "nenhuma resposta com preço para o operador").toEqual([]);
  await ctx.close();
});
