// Refino de ergonomia da Previsão (Fase 5b): o que só existe na apresentação nova — faixa única (estado gravado × simulação,
// atalho "Novo item", status espelhado), teclado, perfis, nomes longos e valores extremos, sem rolagem horizontal.
// Mesmo ambiente local isolado da suíte "previsao" (E2E_BASE/E2E_GATEWAY/E2E_DB). Dados restaurados ao final.
import { test, expect, abrirPrevisao, irParaSemana, estadoDe, SEMANAS, rest, restaurarDados, expandirStatus, esperarEstavel } from "./comum";
import type { Browser, Page } from "@playwright/test";
import { entrarSimulacao } from "./cenarios";

test.use({ storageState: estadoDe("admin") });

const semRolagemHorizontal = (p: Page) => p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1);

test("faixa: Novo item abre o MESMO formulário de Itens previstos (mouse e teclado) e some na simulação", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.atingivel);
  const novo = page.locator("[data-pv=cabecalho]").getByRole("button", { name: "Novo item", exact: true });
  await expect(novo).toBeVisible();
  await novo.focus();
  await page.keyboard.press("Enter");
  await expect(page.getByRole("button", { name: "Adicionar item" })).toBeVisible();
  await expect(page.locator("#pxpv-itens-previstos .stx-form")).toBeInViewport();
  await page.getByRole("button", { name: "Cancelar" }).first().click();
  await expect(page.getByRole("button", { name: "+ Novo item" }).first()).toBeVisible(); // o botão da lista continua lá
  await entrarSimulacao(page);
  await expect(novo).toHaveCount(0); // na simulação o único CTA verde é "Aplicar simulação"
  await page.getByRole("button", { name: "Sair sem aplicar" }).click();
});

test("faixa: estado gravado e status espelham exatamente o bloco Status da programação", async ({ page }) => {
  await abrirPrevisao(page);
  for (const [semana, estado] of [[SEMANAS.atingivel, "ok"], [SEMANAS.naoAtingivel, "alerta"], [SEMANAS.rotas, "indisponivel"]] as const) {
    await irParaSemana(page, semana);
    await expect(page.locator(".pxpv-estado")).toHaveText(/Dados gravados/);
    const st = page.locator("[data-pv=painel] .pxpv-kpi--status");
    await expect(st).toHaveAttribute("data-estado", estado);
    if (estado !== "indisponivel") {
      const titulo = (await page.locator(".stx-prev-status .stx-analise-titulo").first().innerText()).replace(/^[✓⚠]\s*/, "").replace(/\s+/g, " ").trim();
      const sub = (await page.locator(".stx-prev-status .stx-analise-sub").first().innerText()).trim();
      await expect(st.locator(".pxpv-kpi__status")).toHaveText(titulo);
      await expect(st.locator(".pxpv-kpi__sub")).toHaveText(sub);
    } else {
      await expect(st).toContainText("indisponível");
      await expect(st).not.toContainText(/\b0%/);
    }
  }
  // teclado: o status é um link para o bloco completo
  const st = page.locator("[data-pv=painel] .pxpv-kpi--status");
  await st.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#pxpv-status")).toBeInViewport();
});

test("semana vazia: faixa sem painel, Novo item disponível e capacidade explica o vazio", async ({ page }) => {
  await abrirPrevisao(page);
  await irParaSemana(page, SEMANAS.vazia);
  await expect(page.locator("[data-pv=painel]")).toHaveCount(0);
  await expect(page.locator("[data-pv=cabecalho]").getByRole("button", { name: "Novo item", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: /Modo simulação/ })).toHaveCount(0);
  await expect(page.getByText("A análise de capacidade aparece quando a semana tiver itens previstos.")).toBeVisible();
});

async function abrirComo(browser: Browser, perfil: "financeiro" | "previsao", w = 1440, h = 900) {
  const ctx = await browser.newContext({ storageState: estadoDe(perfil), viewport: { width: w, height: h }, locale: "pt-BR", timezoneId: "America/Sao_Paulo" });
  const p = await ctx.newPage();
  await p.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
  await abrirPrevisao(p);
  await irParaSemana(p, SEMANAS.atingivel);
  return { ctx, p };
}

test("perfis: Financeiro vê Meta e Resultado em R$; só Previsão (sem Financeiro) vê o aviso e nunca R$ 0,00", async ({ browser }) => {
  const fin = await abrirComo(browser, "financeiro");
  await expect(fin.p.locator("[data-pv=meta] .stx-destaque-value").first()).toContainText("R$");
  await expect(fin.p.locator("[data-pv=resultado]")).toBeVisible();
  await fin.ctx.close();
  const prev = await abrirComo(browser, "previsao");
  // sem Financeiro: a Meta (custos) vira o aviso — nada de "R$ 0,00/mês" nem de valor zerado no lugar do oculto.
  // (R$ 0,00 legítimo continua possível em outro bloco, ex.: semana sem apontamento no Histórico — regra da V15/17d1c3d.)
  const meta = prev.p.locator("[data-pv=meta]");
  await expect(meta.getByTestId("aviso-preco-oculto")).toBeVisible();
  expect(await meta.innerText()).not.toMatch(/R\$/);
  await expect(prev.p.locator("[data-pv=meta] .stx-destaque-value")).toHaveCount(0);
  await expect(prev.p.locator("[data-pv=painel] .pxpv-leitura__v")).toHaveCount(4); // os 4 números em peças continuam
  await prev.ctx.close();
});

test.describe("nomes longos e valores extremos (semana 07/12, dados restaurados ao final)", () => {
  test.describe.configure({ mode: "serial" });
  test.afterAll(() => restaurarDados());
  test.setTimeout(300_000);
  const NOME = "Sintético P — Simples com um nome de produto extremamente longo para conferir quebra de linha, colunas e faixa sem rolagem lateral";

  test("sem rolagem horizontal em 1920, 1366, 768 e 390; números grandes inteiros", async ({ browser }) => {
    const [prod] = await rest<{ id: string }[]>("produtos?nome=eq.Sint%C3%A9tico%20P%20%E2%80%94%20Simples&select=id");
    await rest(`produtos?id=eq.${prod.id}`, { method: "PATCH", body: JSON.stringify({ nome: NOME }) });
    const [prev] = await rest<{ id: string }[]>("previsoes?semana_inicio=eq.2026-12-07&select=id");
    await rest(`previsao_itens?previsao_id=eq.${prev.id}&produto_id=eq.${prod.id}&tipo=eq.previsto`, { method: "PATCH", body: JSON.stringify({ quantidade: 987654321, produto_nome: NOME }) });
    for (const [w, h] of [[1920, 1080], [1366, 768], [768, 1024], [390, 844]]) {
      const ctx = await browser.newContext({ storageState: estadoDe("admin"), viewport: { width: w, height: h }, locale: "pt-BR", timezoneId: "America/Sao_Paulo", hasTouch: w < 1024 });
      const p = await ctx.newPage();
      await p.clock.setFixedTime(new Date("2026-12-01T10:30:00-03:00"));
      await abrirPrevisao(p);
      await irParaSemana(p, SEMANAS.atingivel);
      await expandirStatus(p);
      await esperarEstavel(p);
      await expect(p.locator("[data-pv=painel]")).toContainText(/987\.\d{3}\.\d{3}/); // previsto total inclui os 987.654.321 (inteiro, separador de milhar, sem notação científica)
      expect(await semRolagemHorizontal(p), `rolagem horizontal em ${w}px`).toBe(true);
      await ctx.close();
    }
  });
});
