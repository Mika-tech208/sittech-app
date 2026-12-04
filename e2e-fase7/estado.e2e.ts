// Frente E — retrato do conteúdo (texto, botões, rótulos, campos, opções) de Apontamentos realizados, Faltas e Ausências e
// Relatórios × perfil, com filtros, resumos e modais abertos pelas mesmas ações. Nada grava. Saída: retratos/<rotulo>/estado/*.json
import { test, expect, PERFIS, novaPagina, abrir, retrato, gravarRetrato, recriarBanco, filtrarDatas } from "./comum";

const g = (nome: string, d: unknown) => gravarRetrato(`estado/${nome}`, d);
test.beforeAll(async () => { await recriarBanco("semente-op.sql"); });

for (const perfil of PERFIS) {
  test(`telas — ${perfil.id}`, async ({ browser }) => {
    const { ctx, page, externos } = await novaPagina(browser, perfil.id);
    await abrir(page, "/producao-real/apontamentos");
    await page.waitForTimeout(2500);
    g(`realizados-${perfil.id}`, await retrato(page));
    await abrir(page, "/producao-real/ausencias");
    await page.waitForTimeout(2000);
    g(`ausencias-${perfil.id}`, await retrato(page));
    await abrir(page, "/relatorios");
    await page.waitForTimeout(3000);
    g(`relatorios-${perfil.id}`, await retrato(page));
    await ctx.close();
    expect(externos).toEqual([]);
  });
}

for (const perfil of ["admin", "operadorA", "operadorB"] as const) {
  test(`realizados: filtros, resumo, edição, período confirmado — ${perfil}`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, perfil);
    await abrir(page, "/producao-real/apontamentos", ".stx-apr-row");
    await page.locator(".stx-apr-filtros-toggle").click();
    g(`realizados-filtros-${perfil}`, await retrato(page));
    // resumo de uma produção e de um sem produção (01/12 M2 da semente)
    await filtrarDatas(page, "01/12/2026", "01/12/2026");
    g(`realizados-0112-${perfil}`, await retrato(page));
    await page.locator(".stx-apr-row").filter({ has: page.locator(".estado-produzindo") }).first().click();
    await expect(page.locator(".stx-ap-modal-card")).toBeVisible();
    await page.waitForTimeout(1500);
    g(`realizados-resumo-producao-${perfil}`, await retrato(page));
    await page.getByRole("button", { name: "Editar apontamento" }).click();
    await page.waitForTimeout(1500);
    g(`realizados-editar-producao-${perfil}`, await retrato(page));
    await page.getByRole("button", { name: "Cancelar" }).last().click();
    if (await page.getByRole("button", { name: "Excluir apontamento" }).count()) {
      await page.getByRole("button", { name: "Excluir apontamento" }).click();
      g(`realizados-confirmar-exclusao-${perfil}`, await retrato(page));
      await page.getByRole("button", { name: "Cancelar" }).last().click();
    }
    await page.locator(".stx-ap-modal-card").getByRole("button", { name: "Fechar" }).last().click();
    await page.locator(".stx-apr-row").filter({ has: page.locator(".estado-sem_producao") }).first().click();
    await page.waitForTimeout(800);
    g(`realizados-resumo-sem-producao-${perfil}`, await retrato(page));
    await page.getByRole("button", { name: "Editar apontamento" }).click();
    await page.waitForTimeout(800);
    g(`realizados-editar-sem-producao-${perfil}`, await retrato(page));
    if (await page.getByRole("button", { name: "Na verdade houve produção neste período →" }).count()) {
      await page.getByRole("button", { name: "Na verdade houve produção neste período →" }).click();
      await page.waitForTimeout(1500);
      g(`realizados-converter-${perfil}`, await retrato(page));
    }
    await page.keyboard.press("Escape");
    await ctx.close();
  });
}

test("realizados: REGULARIZAR (admin)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/producao-real/apontamentos", ".stx-apr-row");
  await page.getByRole("button", { name: "REGULARIZAR APONTAMENTOS ANTERIORES" }).click();
  await page.waitForTimeout(3000);
  g("realizados-regularizar", await retrato(page));
  await ctx.close();
});

for (const perfil of ["admin", "operadorB"] as const) {
  test(`ausências: filtros, lista de novembro, registrar e detalhe — ${perfil}`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, perfil);
    await abrir(page, "/producao-real/ausencias");
    await page.waitForTimeout(1500);
    await filtrarDatas(page, "01/11/2026", "30/11/2026");
    g(`ausencias-novembro-${perfil}`, await retrato(page));
    await page.locator(".stx-apr-row").first().click();
    await page.waitForTimeout(800);
    g(`ausencias-detalhe-${perfil}`, await retrato(page));
    await page.getByRole("button", { name: "Editar ausência" }).click();
    g(`ausencias-detalhe-editar-${perfil}`, await retrato(page));
    await page.getByRole("button", { name: "Cancelar" }).last().click();
    await page.locator(".stx-ap-modal-card").getByRole("button", { name: "Fechar" }).last().click();
    await page.getByRole("button", { name: "+ Registrar ausência" }).click();
    await page.waitForTimeout(800);
    g(`ausencias-registrar-${perfil}`, await retrato(page));
    const m = page.locator(".stx-ap-modal-card");
    await m.locator("select").first().selectOption({ index: 1 });
    await m.locator("select").nth(1).selectOption("atraso");
    g(`ausencias-registrar-atraso-${perfil}`, await retrato(page));
    await m.getByText("Funcionário ainda não chegou").click();
    g(`ausencias-registrar-atraso-aberto-${perfil}`, await retrato(page));
    await m.getByText("Lançar vários dias de uma vez").click();
    const d = m.getByPlaceholder("dd/mm/aaaa");
    await d.nth(1).fill("05/12/2026"); await d.nth(1).press("Escape");
    await page.waitForTimeout(500);
    g(`ausencias-registrar-lote-${perfil}`, await retrato(page));
    await ctx.close();
  });
}

test("relatórios: versões e paginação (admin)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/relatorios", ".stx-rel-tabela");
  await page.waitForTimeout(1500);
  const versoes = page.locator(".stx-rel-tabela").getByRole("button", { name: /^Versões \(/ });
  if (await versoes.count()) { await versoes.first().click(); await page.waitForTimeout(2000); }
  g("relatorios-versoes", await retrato(page));
  await page.locator(".stx-rel-filtros select").nth(1).selectOption({ label: "Planejado" });
  await page.waitForTimeout(2000);
  g("relatorios-filtro-planejado", await retrato(page));
  await page.locator(".stx-rel-filtros input").fill("zzz");
  await page.waitForTimeout(2500);
  g("relatorios-busca-vazia", await retrato(page));
  await ctx.close();
});
