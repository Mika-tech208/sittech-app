// Tabela integrada (04/12) — régua POR PRODUTO gravada UMA vez sobre o código de BASE (refino 635c457, sem nenhuma mudança da tabela):
// para cada cenário, o conteúdo por produto (lista "Itens previstos" + linha de andamento) e o conteúdo por bloco.
// Nunca sobrescreve: se a pasta já tiver o arquivo, o teste falha (régua não é regravada automaticamente).
import fs from "node:fs";
import path from "node:path";
import { test, expect, abrirPrevisao, irParaSemana, extrairConteudo, extrairLinhasPorProduto, estadoDe } from "./comum";
import { CENARIOS } from "./cenarios";

const PASTA = process.env.E2E_PASTA_TABELA || path.join(__dirname, "referencia-tabela");
test.describe.configure({ mode: "serial" });

for (const c of CENARIOS) {
  test(`base por produto — ${c.nome}`, async ({ browser }) => {
    fs.mkdirSync(PASTA, { recursive: true });
    const arq = path.join(PASTA, `${c.nome}.json`);
    expect(fs.existsSync(arq), `${arq} já existe: a régua não é regravada automaticamente`).toBe(false);
    const ctx = await browser.newContext({ storageState: estadoDe(c.perfil), viewport: { width: 1440, height: 900 }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
    const page = await ctx.newPage();
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
    await page.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
    await abrirPrevisao(page);
    await irParaSemana(page, c.semana);
    if (c.acoes) await c.acoes(page);
    const porProduto = await extrairLinhasPorProduto(page);
    const conteudo = await extrairConteudo(page);
    fs.writeFileSync(arq, JSON.stringify({ porProduto, conteudo }, null, 2));
    await ctx.close();
  });
}
