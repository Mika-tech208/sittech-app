// Fase 8 / Frente D — retrato do conteúdo (texto, botões com título, rótulos, campos, opções) de Máquinas, Usuários e Relatórios
// × perfil, com formulários, expansões e filtros abertos pelas mesmas ações. Nada grava (só abre/fecha).
// Saída: retratos/<rotulo>/estado/*.json (comparados ANTES × DEPOIS pelo comparar.e2e.ts).
import type { Page } from "@playwright/test";
import { test, expect, PERFIS, novaPagina, abrir, retrato, gravarRetrato, recriarBanco } from "./comum";

const TELAS = [
  { id: "maquinas", rota: "/maquinas" },
  { id: "usuarios", rota: "/?aba=usuarios" },
  { id: "relatorios", rota: "/relatorios" },
] as const;

const g = (nome: string, d: unknown) => gravarRetrato(`estado/${nome}`, d);
const clicarTitulo = (page: Page, titulo: string, n = 0) => page.locator(`button[title="${titulo}"]`).nth(n).click();
const linha = (p: Page, sel: string, texto: string) => p.locator(sel).filter({ hasText: texto }).first();

test.beforeAll(async () => { await recriarBanco(); });

for (const perfil of PERFIS) {
  test(`telas — ${perfil.id}`, async ({ browser }) => {
    const { ctx, page, externos } = await novaPagina(browser, perfil.id);
    for (const tela of TELAS) {
      await abrir(page, tela.rota);
      await page.waitForTimeout(1200);
      g(`${tela.id}-${perfil.id}`, await retrato(page));
    }
    await ctx.close();
    expect(externos).toEqual([]);
  });
}

test("máquinas: expansão e formulários — admin", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/maquinas", ".stx-entry");
  await page.locator(".stx-entry").first().click();
  g("maquinas-expandida", await retrato(page));
  await page.locator(".stx-entry").nth(1).click();
  g("maquinas-expandida-2", await retrato(page));
  await page.locator(".stx-entry").nth(1).click();
  g("maquinas-recolhida", await retrato(page));
  await page.getByRole("button", { name: "+ Nova máquina" }).click();
  g("maquinas-form-nova", await retrato(page));
  await page.locator(".stx-form select").first().selectOption("__nova__");
  g("maquinas-form-nova-operacao", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).last().click();
  await clicarTitulo(page, "Editar", 2);
  g("maquinas-form-editar", await retrato(page));
  await ctx.close();
});

test("usuários: formulários, preset e edição de cada perfil — admin", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/?aba=usuarios", ".stx-entry");
  await page.getByRole("button", { name: "+ Novo usuário" }).click();
  g("usuarios-form-novo", await retrato(page));
  await page.getByRole("button", { name: "Supervisão de Produção" }).click();
  g("usuarios-form-novo-preset", await retrato(page));
  await page.locator(".stx-form-grid select").first().selectOption("admin");
  g("usuarios-form-novo-admin", await retrato(page));
  await page.locator(".stx-form-grid select").first().selectOption("usuario");
  g("usuarios-form-novo-volta-usuario", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  for (const e of ["usuario1@e2e.invalid", "usuario2@e2e.invalid", "capacidade-integ@e2e.invalid", "semperm@e2e.invalid", "admin2@e2e.invalid"]) {
    await linha(page, ".stx-entry", e).locator('button[title="Editar"]').click();
    await page.waitForTimeout(900);
    g(`usuarios-form-editar-${e.split("@")[0]}`, await retrato(page));
    await page.getByRole("button", { name: "Cancelar" }).click();
  }
  await clicarTitulo(page, "Redefinir senha", 2);
  g("usuarios-reset-senha", await retrato(page));
  await ctx.close();
});

test("relatórios: versões, filtros e busca — admin", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrir(page, "/relatorios", ".stx-rel-tabela");
  await page.waitForTimeout(1500);
  const versoes = page.locator(".stx-rel-tabela").getByRole("button", { name: /^Versões \(/ });
  if (await versoes.count()) { await versoes.first().click(); await page.waitForTimeout(2000); }
  g("relatorios-versoes", await retrato(page));
  await page.locator(".stx-rel-filtros select").nth(1).selectOption({ label: "Planejado" });
  await page.waitForTimeout(2000);
  g("relatorios-filtro-planejado", await retrato(page));
  await page.locator(".stx-rel-filtros select").nth(1).selectOption({ label: "Todos" });
  await page.locator(".stx-rel-filtros select").nth(2).selectOption({ label: "PARCIAL" });
  await page.waitForTimeout(2000);
  g("relatorios-filtro-parcial", await retrato(page));
  await page.locator(".stx-rel-filtros input").fill("zzz");
  await page.waitForTimeout(2500);
  g("relatorios-busca-vazia", await retrato(page));
  await ctx.close();
});
