/* eslint-disable @typescript-eslint/no-explicit-any -- referência JSON livre */
// CONTEÚDO (somente leitura): mesmos textos, valores, ordem, tons, estados e ações, por perfil, antes × depois.
// E2E_MODO=antes grava referencia/*.json sobre o código 988cc99; E2E_MODO=depois compara (nunca regrava).
import fs from "node:fs";
import { test, expect } from "@playwright/test";
import { abrir, alternarModoPrivado, conferirRef, gravarRede, paginaDe, refJson, semValores, MODO, AGORA_SEM_MES, type PerfilId } from "./comum";
import { extrairBI, extrairCustoHora, extrairCustos, extrairFaturamento, extrairFormulario, extrairInicio } from "./extrair";

/** A15 (decisão do usuário): o cabeçalho do Início passa de "Visão geral" para "Início" — única diferença de texto aprovada. */
const A15 = (r: any) => ({ ...r, titulo: r.titulo === "Visão geral" ? "Início" : r.titulo });

const COM_FIN: PerfilId[] = ["admin", "financeiro"];
const SEM_FIN: PerfilId[] = ["semfin", "custohora", "operador"];

/** Sem Financeiro nas telas da Frente C: compara a estrutura com os valores normalizados e exige o aviso + nenhum "R$ 0,00". */
async function conferirSemFin(page: import("@playwright/test").Page, nome: string, valor: unknown) {
  if (MODO === "antes") return conferirRef(nome, valor);
  const ref = JSON.parse(fs.readFileSync(refJson(nome), "utf8"));
  expect(semValores(valor), `estrutura × ANTES sem valores (${nome})`).toEqual(semValores(ref));
  await expect(page.getByTestId("aviso-preco-oculto").first()).toBeVisible();
  const texto = await page.locator("[data-f7-tela]").innerText();
  expect(texto, "nunca R$ 0,00 no lugar de valor oculto").not.toContain("R$ 0,00");
}

const mesAnterior = (p: import("@playwright/test").Page) => p.locator(".stx-nav-btn").first().or(p.getByRole("button", { name: "Mês anterior" }));

test.describe("Início", () => {
  for (const perfil of ["admin", "financeiro", "semfin", "semperm"] as PerfilId[]) {
    test(`Início — ${perfil}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, perfil);
      const rede = gravarRede(page);
      await abrir(page, "/");
      const c = await extrairInicio(page);
      conferirRef(`inicio-${perfil}`, c, A15);
      conferirRef(`rede-inicio-${perfil}`, rede());
      if (!COM_FIN.includes(perfil)) {
        expect(await page.locator(".stx-content").innerText()).not.toMatch(/R\$/);
      }
      if (COM_FIN.includes(perfil)) {
        await alternarModoPrivado(page);
        conferirRef(`inicio-${perfil}-privado`, await extrairInicio(page), A15);
      }
      await fechar();
    });
  }
  test("Início — admin, mês sem faturamento (jan/2027)", async ({ browser }) => {
    const { page, fechar } = await paginaDe(browser, "admin", { agora: AGORA_SEM_MES });
    await abrir(page, "/");
    conferirRef("inicio-admin-sem-mes", await extrairInicio(page), A15);
    await fechar();
  });
  test("Início — operador é redirecionado para /producao-real", async ({ browser }) => {
    const { page, fechar } = await paginaDe(browser, "operador");
    await page.goto("/");
    await page.waitForURL(/\/producao-real/, { timeout: 90_000 });
    expect(new URL(page.url()).pathname).toBe("/producao-real");
    await fechar();
  });
});

test.describe("Custos mensais", () => {
  for (const perfil of [...COM_FIN, ...SEM_FIN]) {
    test(`Custos — ${perfil}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, perfil);
      const rede = gravarRede(page);
      await abrir(page, "/?aba=custos");
      const ok = COM_FIN.includes(perfil) ? (n: string, v: unknown) => conferirRef(n, v) : (n: string, v: unknown) => conferirSemFin(page, n, v);
      await ok(`custos-${perfil}`, await extrairCustos(page));
      conferirRef(`rede-custos-${perfil}`, rede());
      if (perfil === "admin") {
        await alternarModoPrivado(page);
        conferirRef("custos-admin-privado", await extrairCustos(page));
        await alternarModoPrivado(page);
        await mesAnterior(page).click();
        await page.waitForTimeout(300);
        conferirRef("custos-admin-nov", await extrairCustos(page));
        await page.getByRole("button", { name: "+ Novo custo fixo" }).click();
        conferirRef("custos-form-fixo", await extrairFormulario(page));
        await page.getByRole("button", { name: "Cancelar" }).click();
        await page.getByRole("button", { name: "+ Novo custo pontual" }).click();
        conferirRef("custos-form-pontual", await extrairFormulario(page));
      }
      await fechar();
    });
  }
});

test.describe("Faturamento mensal", () => {
  for (const perfil of [...COM_FIN, ...SEM_FIN]) {
    test(`Faturamento — ${perfil}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, perfil);
      const rede = gravarRede(page);
      await abrir(page, "/?aba=faturamento");
      const ok = COM_FIN.includes(perfil) ? (n: string, v: unknown) => conferirRef(n, v) : (n: string, v: unknown) => conferirSemFin(page, n, v);
      await ok(`faturamento-${perfil}`, await extrairFaturamento(page));
      conferirRef(`rede-faturamento-${perfil}`, rede());
      if (perfil === "admin") {
        await alternarModoPrivado(page);
        conferirRef("faturamento-admin-privado", await extrairFaturamento(page));
        await alternarModoPrivado(page);
        await mesAnterior(page).click();
        await page.waitForTimeout(300);
        conferirRef("faturamento-admin-nov", await extrairFaturamento(page));
        await page.locator('.stx-hist-row:not(.stx-hist-head), [data-f7="historico"] tbody tr').nth(2).click();
        await page.waitForTimeout(300);
        conferirRef("faturamento-admin-historico-3", await extrairFaturamento(page));
        await page.getByRole("button", { name: "+ Novo lançamento" }).click();
        conferirRef("faturamento-form", await extrairFormulario(page));
      }
      await fechar();
    });
  }
});

test.describe("Análise de faturamento", () => {
  for (const perfil of [...COM_FIN, ...SEM_FIN]) {
    test(`BI — ${perfil}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, perfil);
      const rede = gravarRede(page);
      await abrir(page, "/?aba=bi");
      const ok = COM_FIN.includes(perfil) ? (n: string, v: unknown) => conferirRef(n, v) : (n: string, v: unknown) => conferirSemFin(page, n, v);
      await ok(`bi-${perfil}`, await extrairBI(page));
      conferirRef(`rede-bi-${perfil}`, rede());
      if (perfil === "admin") {
        await alternarModoPrivado(page);
        conferirRef("bi-admin-privado", await extrairBI(page));
        await alternarModoPrivado(page);
        await page.getByRole("button", { name: "Um mês específico" }).click();
        await page.waitForTimeout(400);
        conferirRef("bi-admin-mes", await extrairBI(page));
        await page.getByRole("button", { name: "Intervalo de meses" }).click();
        await page.waitForTimeout(400);
        conferirRef("bi-admin-intervalo", await extrairBI(page));
        await page.getByRole("button", { name: "Todo o período" }).click();
        await page.waitForTimeout(400);
        for (const [i, tipo] of [[0, "Linha"], [1, "Área"], [2, "Barra"]] as const) {
          await page.locator(".stx-chart-type-toggle").nth(i).getByRole("button", { name: tipo }).click();
        }
        await page.waitForTimeout(500);
        conferirRef("bi-admin-tipos", await extrairBI(page));
      }
      await fechar();
    });
  }
});

test.describe("Custo por hora", () => {
  for (const perfil of ["admin", "financeiro", "custohora", "semfin", "operador"] as PerfilId[]) {
    test(`Custo por hora — ${perfil}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, perfil);
      const rede = gravarRede(page);
      await abrir(page, "/custo-hora");
      conferirRef(`custohora-${perfil}`, await extrairCustoHora(page));
      conferirRef(`rede-custohora-${perfil}`, rede());
      if (perfil === "admin") {
        await alternarModoPrivado(page);
        conferirRef("custohora-admin-privado", await extrairCustoHora(page));
      }
      await fechar();
    });
  }
});
