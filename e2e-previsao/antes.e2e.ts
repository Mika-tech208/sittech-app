// Captura do ANTES (código de feat/precision-ui-produtos, sem NENHUMA mudança da Fase 5): conteúdo por bloco em cada cenário e imagens.
// Rodado UMA vez antes de codar; os JSON ficam em e2e-previsao/referencia (fora do Git) e são a régua do "depois".
import fs from "node:fs";
import path from "node:path";
import { test, expect, abrirPrevisao, irParaSemana, extrairConteudo, estadoDe, PASTA_REF, capturar, SEMANAS } from "./comum";
import { CENARIOS } from "./cenarios";

test.describe.configure({ mode: "serial" });

for (const c of CENARIOS) {
  test(`antes — ${c.nome}`, async ({ browser }) => {
    fs.mkdirSync(PASTA_REF, { recursive: true });
    const ctx = await browser.newContext({ storageState: estadoDe(c.perfil), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
    await abrirPrevisao(page);
    await irParaSemana(page, c.semana);
    if (c.acoes) await c.acoes(page);
    const conteudo = await extrairConteudo(page);
    expect(conteudo.ordem.length).toBeGreaterThan(1);
    const extras = c.extras ? await c.extras(page) : {};
    fs.writeFileSync(path.join(PASTA_REF, `${c.nome}.json`), JSON.stringify({ ...conteudo, extras }, null, 2));
    await ctx.close();
  });
}

test("antes — perfil sem a permissão Previsão e erro de carga", async ({ browser }) => {
  const ctx = await browser.newContext({ storageState: estadoDe("usuario1"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await ctx.newPage();
  await p.goto("/previsao");
  await expect(p.getByText("Você não tem permissão para acessar esta área.")).toBeVisible({ timeout: 90_000 });
  fs.writeFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), "Você não tem permissão para acessar esta área.");
  await ctx.close();
  // erro de carga: a consulta de máquinas falha (500) — a tela mostra a mensagem do hook
  const ctx2 = await browser.newContext({ storageState: estadoDe("admin"), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p2 = await ctx2.newPage();
  await p2.route(/\/rest\/v1\/maquinas/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "falha simulada" }) }));
  await abrirPrevisao(p2);
  fs.writeFileSync(path.join(PASTA_REF, "admin-erro-carga.json"), JSON.stringify(await extrairConteudo(p2), null, 2));
  await ctx2.close();
});

test("antes — imagens", async ({ browser }) => {
  test.setTimeout(900_000);
  for (const c of [
    { nome: "antes-01-previsao-1920-claro", w: 1920, h: 1080, tema: "light" as const, semana: SEMANAS.atingivel },
    { nome: "antes-02-previsao-1920-escuro", w: 1920, h: 1080, tema: "dark" as const, semana: SEMANAS.atingivel },
    { nome: "antes-03-previsao-1366-claro", w: 1366, h: 768, tema: "light" as const, semana: SEMANAS.atingivel },
    { nome: "antes-04-pagina-inteira-atingivel-1920-claro", w: 1920, h: 1080, tema: "light" as const, inteira: true, semana: SEMANAS.atingivel },
    { nome: "antes-05-pagina-inteira-gargalos-1920-claro", w: 1920, h: 1080, tema: "light" as const, inteira: true, semana: SEMANAS.naoAtingivel },
    { nome: "antes-06-pagina-inteira-rotas-1920-claro", w: 1920, h: 1080, tema: "light" as const, inteira: true, semana: SEMANAS.rotas },
    { nome: "antes-07-tablet-768", w: 768, h: 1024, tema: "light" as const, semana: SEMANAS.atingivel },
    { nome: "antes-08-smartphone-390", w: 390, h: 844, tema: "light" as const, semana: SEMANAS.atingivel },
  ]) await capturar(browser, { perfil: "admin", ...c });
});
