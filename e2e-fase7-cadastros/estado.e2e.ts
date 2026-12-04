// Frente D — retrato do conteúdo (texto, botões com título, rótulos, campos, opções) de cada tela × perfil, com os
// formulários e modais abertos pelas mesmas ações. Nada grava (só abre/fecha). Saída: retratos/<rotulo>/estado/*.json
import type { Page } from "@playwright/test";
import { test, expect, PERFIS, novaPagina, abrir, retrato, gravarRetrato, recriarBanco } from "./comum";

const TELAS = [
  { id: "maquinas", rota: "/maquinas" },
  { id: "funcionarios", rota: "/?aba=funcionarios" },
  { id: "usuarios", rota: "/?aba=usuarios" },
  { id: "importar", rota: "/?aba=importar" },
  { id: "dados-importados", rota: "/?aba=prDadosImportados" },
] as const;

const g = (nome: string, d: unknown) => gravarRetrato(`estado/${nome}`, d);
const clicarTitulo = (page: Page, titulo: string, n = 0) => page.locator(`button[title="${titulo}"]`).nth(n).click();

test.beforeAll(async () => { await recriarBanco(); });

for (const perfil of PERFIS) {
  test(`telas — ${perfil.id}`, async ({ browser }) => {
    const { ctx, page, externos } = await novaPagina(browser, perfil.id);
    for (const tela of TELAS) {
      await abrir(page, tela.rota);
      g(`${tela.id}-${perfil.id}`, await retrato(page));
    }
    // Minha conta (modal global) — pelo menu do usuário (a tela AcessoNegado não monta o modal, D14: abre-se de uma aba do monólito)
    await abrir(page, "/?aba=prDadosImportados");
    await page.locator(".pxn-usuario-btn").click();
    await page.getByRole("button", { name: "Minha conta" }).click();
    await expect(page.locator(".stx-modal-backdrop")).toBeVisible();
    g(`minha-conta-${perfil.id}`, await retrato(page));
    await ctx.close();
    expect(externos).toEqual([]);
  });
}

test("formulários e modais — admin", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  // ---- Máquinas
  await abrir(page, "/maquinas", ".stx-entry");
  await page.locator(".stx-entry").first().click();
  g("maquinas-expandida", await retrato(page));
  await page.locator(".stx-entry").nth(1).click();
  g("maquinas-expandida-2", await retrato(page));
  await page.getByRole("button", { name: "+ Nova máquina" }).click();
  g("maquinas-form-nova", await retrato(page));
  await page.locator(".stx-form select").first().selectOption("__nova__");
  g("maquinas-form-nova-operacao", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).last().click();
  await clicarTitulo(page, "Editar", 2);
  g("maquinas-form-editar", await retrato(page));
  // ---- Funcionários
  await abrir(page, "/?aba=funcionarios", ".stx-func-card");
  await page.getByRole("button", { name: "+ Novo funcionário" }).click();
  g("funcionarios-form-novo", await retrato(page));
  await page.getByRole("button", { name: "+ Adicionar item de custo" }).click();
  g("funcionarios-form-novo-item", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  await clicarTitulo(page, "Editar", 1);
  g("funcionarios-form-editar", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  for (const f of ["Inativos", "Todos"]) {
    await page.getByRole("button", { name: new RegExp(`^${f} \\(`) }).click();
    g(`funcionarios-filtro-${f.toLowerCase()}`, await retrato(page));
  }
  await page.getByRole("button", { name: /^Ativos \(/ }).click();
  await page.getByRole("button", { name: "DESATIVAR FUNCIONÁRIO" }).first().click();
  await expect(page.locator(".stx-modal-card")).toBeVisible();
  await page.waitForTimeout(1500);
  g("funcionarios-modal-desativar", await retrato(page));
  await page.locator(".stx-modal-card").getByRole("button", { name: /Cancelar|Fechar/ }).first().click();
  await clicarTitulo(page, "Unificar cadastro duplicado (somente administrador)", 0);
  await expect(page.locator(".stx-modal-card")).toBeVisible();
  await page.waitForTimeout(1500);
  g("funcionarios-modal-unificar", await retrato(page));
  await page.locator(".stx-modal-card").getByRole("button", { name: /Cancelar|Fechar/ }).first().click();
  // ---- Usuários
  await abrir(page, "/?aba=usuarios", ".stx-entry");
  await page.getByRole("button", { name: "+ Novo usuário" }).click();
  g("usuarios-form-novo", await retrato(page));
  await page.getByRole("button", { name: "Supervisão de Produção" }).click();
  g("usuarios-form-novo-preset", await retrato(page));
  await page.locator(".stx-form-grid select").first().selectOption("admin");
  g("usuarios-form-novo-admin", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  await clicarTitulo(page, "Editar", 3);
  await page.waitForTimeout(800);
  g("usuarios-form-editar", await retrato(page));
  await page.getByRole("button", { name: "Cancelar" }).click();
  await clicarTitulo(page, "Redefinir senha", 2);
  g("usuarios-reset-senha", await retrato(page));
  // ---- Importar (backup é só leitura)
  await abrir(page, "/?aba=importar");
  await page.getByRole("button", { name: "Gerar backup" }).click();
  await expect(page.getByRole("button", { name: "Baixar arquivo" })).toBeVisible();
  g("importar-backup", await retrato(page));
  // ---- Minha conta: mensagens de validação (não grava: senha atual errada)
  await page.locator(".pxn-usuario-btn").click();
  await page.getByRole("button", { name: "Minha conta" }).click();
  const m = page.locator(".stx-modal-card");
  const senhas = m.locator('input[type="password"]');
  await senhas.nth(0).fill("errada-e2e");
  await senhas.nth(1).fill("abc");
  await senhas.nth(2).fill("abc");
  await m.getByRole("button", { name: "Salvar nova senha" }).click();
  await page.waitForTimeout(1500);
  g("minha-conta-senha-errada", await retrato(page));
  await m.getByRole("button", { name: "Fechar" }).click();
  await ctx.close();
});
