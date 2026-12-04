// Fase 5b (refino da Capacidade): a suíte e2e-capacidade COMPLETA contra a régua da integração 988cc99 (ref-integracao.e2e.ts).
// Mesmos números: o estado de cada semana × perfil é comparado depois de desfazer SÓ a formatação pt-BR (R1–R3 em comum.ts).
// Roda igual sobre o código da integração (linha de base) e sobre o refino (DEPOIS).
import fs from "node:fs";
import path from "node:path";
import {
  test, expect, extrairDepois, abrirCapacidade, estadoDasSemanas, novaPagina, avancarSemanas, rest, estadoDe, ariaReguas,
  desformatarEstado, desformatarSemanas, desformatarTexto, PASTA_REF, type EstadoCap, type PerfilId,
} from "./comum";

test.describe.configure({ mode: "serial" });
test.use({ storageState: estadoDe("admin") });

const ref = <T,>(n: string): T => JSON.parse(fs.readFileSync(path.join(PASTA_REF, n), "utf8")) as T;
const REFINO = process.env.E2E_REFINO === "1"; // 1 = código do refino (verifica também os elementos novos)

for (const perfil of ["admin", "capacidade", "capprev", "financeiro"] as PerfilId[]) {
  test(`${perfil}: 4 semanas com os mesmos números, textos, ordem e tons da integração`, async ({ browser }) => {
    const { ctx, page } = await novaPagina(browser, perfil);
    await abrirCapacidade(page);
    const depois = await estadoDasSemanas(page, extrairDepois);
    expect(desformatarSemanas(depois)).toEqual(ref<Record<string, EstadoCap>>(`ref-${perfil}.json`));
    // régua: o % do nome acessível não muda
    expect((await ariaReguas(page)).map((r) => ({ ...r, aria: desformatarTexto(r.aria) }))).toEqual(ref(`ref-${perfil}-reguas-21-12.json`));
    await ctx.close();
  });
}

test("admin: modo privado igual à integração", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  await page.waitForTimeout(300);
  expect(desformatarEstado(await extrairDepois(page))).toEqual(ref<EstadoCap>("ref-admin-privado-21-12.json"));
});

test("V15: coluna Lucro/hora só com preço E Financeiro; ordem neutra sem preço; sem texto de rentabilidade", async ({ browser }) => {
  const casos: { perfil: PerfilId; coluna: boolean; refOrdem: string }[] = [
    { perfil: "admin", coluna: true, refOrdem: "ordenado pelo maior lucro/hora" },
    { perfil: "financeiro", coluna: true, refOrdem: "ordenado pelo maior lucro/hora" },
    { perfil: "capprev", coluna: false, refOrdem: "ordenado pelo maior lucro/hora" },
    { perfil: "capacidade", coluna: false, refOrdem: "na ordem da previsão" },
  ];
  for (const c of casos) {
    const { ctx, page } = await novaPagina(browser, c.perfil);
    await abrirCapacidade(page);
    await avancarSemanas(page, 3);
    const tabela = page.locator("table").first();
    await expect(tabela.getByRole("columnheader", { name: /Lucro/ })).toHaveCount(c.coluna ? 1 : 0);
    await expect(page.getByTestId("cap-alocacao-ref")).toHaveText(c.refOrdem);
    if (c.perfil === "capacidade") {
      const texto = await page.getByTestId("capacidade-pagina").innerText();
      // (o NOME do produto sintético "Etiqueta A (maior lucro)" é dado, não texto de rentabilidade)
      expect(texto.replace(/\(maior lucro\)/g, "")).not.toMatch(/lucro|rentab|R\$/i);
    }
    await ctx.close();
  }
});

test("sobrecarga: acima de 100% é sobrecarga (régua, selo, aviso) e o valor real fica escrito", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  const op = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Rosquear + Parafusar", { exact: true }) });
  await expect(op).toHaveAttribute("data-sobrecarga", "true");
  expect(desformatarTexto((await op.getByTestId("uso").textContent()) ?? "").replace(/\s+/g, " ").trim()).toBe("58.1h de 34.9h · 167%");
  await expect(op.locator(".px-badge", { hasText: "Sobrecarga" })).toBeVisible();
  await expect(op.getByRole("img")).toHaveAttribute("aria-label", /167% de 100%, capacidade acima de 100%/);
  await expect(page.getByText("Sobrecarga: acima de 100% da capacidade da semana")).toBeVisible();
  // Registro (#34, motor): Etiquetar fica com sobra negativa ínfima e aparece como sobrecarga a "34.9h de 34.9h · 100%" — igual à integração/main.
  const etq = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Etiquetar", { exact: true }) });
  await expect(etq).toHaveAttribute("data-sobrecarga", "true");
  if (REFINO) {
    await expect(op.getByTestId("cap-excesso")).toHaveText("+67% acima da capacidade · 23,2 h a mais");
    await expect(page.getByTestId("cap-marca-100")).toBeVisible(); // escala 0 · 100% · 125% sobre as réguas
    await expect(page.getByTestId("cap-legenda-teto")).toHaveCount(1); // 167% passa do teto visual (125%)
    // 04/12: excesso menor que 0,05 h (aqui -2^-49 h) não aparece mais como "0,0 h" sem explicar (critério do motor intacto)
    await expect(etq.getByTestId("cap-excesso")).toHaveText("No limite: menos de 1 s acima da capacidade. Arredondado, aparece como 100%.");
  }
});

test("indisponível nunca vira zero: semana com rotas alternativas", async ({ page }) => {
  await abrirCapacidade(page);
  const e = await extrairDepois(page);
  expect(e.indisponiveis).toHaveLength(2);
  expect(e.numeros).toEqual([]);
  expect(e.alocacao).toEqual([]);
  expect(e.operacoes).toEqual([]);
  await expect(page.getByTestId("capacidade-indisponivel")).toBeVisible();
  await expect(page.getByText("Máquinas nesta semana")).toBeVisible();
});

test("semana vazia: mensagem da tela, sem números", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 1);
  await expect(page.getByTestId("cap-vazio")).toHaveText('Nenhum item previsto pra 07/12 a 13/12/2026 ainda. Lance em "Previsão semanal".');
  await expect(page.getByTestId("cap-numero")).toHaveCount(0);
});

test("cadastro PERMANENTE: padrão de dias úteis grava na empresa e só muda semanas sem dias definidos", async ({ page }) => {
  const padrao = async () => (await rest<{ dias_uteis_semana: number }[]>("configuracoes_empresa?select=dias_uteis_semana"))[0].dias_uteis_semana;
  expect(Number(await padrao())).toBe(5);
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  const campo = page.getByLabel("Padrão de dias úteis por semana (semanas novas)");
  await expect(campo).toHaveValue("5");
  await campo.fill("6");
  await expect.poll(async () => Number(await padrao())).toBe(6);
  await expect(page.getByTestId("cap-dias")).toHaveText("Esta semana: 6 dias produtivos — definidos na Previsão Semanal.");
  await avancarSemanas(page, 1);
  await expect(page.getByTestId("cap-dias")).toHaveText("Esta semana: 4 dias produtivos — definidos na Previsão Semanal.");
  await page.getByLabel("Padrão de dias úteis por semana (semanas novas)").fill("5");
  await expect.poll(async () => Number(await padrao())).toBe(5);
});

const maqId = async (nome: string) => (await rest<{ id: string }[]>(`maquinas?select=id&nome=eq.${encodeURIComponent(nome)}`))[0].id;
const indisp = async (semana: string) =>
  ((await rest<{ previsao_maquinas_indisponiveis: { maquina_id: string }[] }[]>(`previsoes?select=previsao_maquinas_indisponiveis(maquina_id)&semana_inicio=eq.${semana}`))[0]?.previsao_maquinas_indisponiveis ?? []).map((m) => m.maquina_id);

test("configuração TEMPORÁRIA (mouse): desligar e religar grava só na semana 14/12 e persiste", async ({ page }) => {
  const maq = await maqId("Rosqueadeira 5");
  expect(await indisp("2026-12-14")).toEqual([]);
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  const linha = () => page.getByTestId("cap-maquina").filter({ has: page.getByTestId("nome").getByText("Rosqueadeira 5", { exact: true }) });
  const sw = linha().getByRole("switch");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(linha().getByText("indisponível nesta semana")).toBeVisible();
  await expect.poll(() => indisp("2026-12-14")).toEqual([maq]);
  expect(await indisp("2026-12-21")).not.toContain(maq);
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  await expect(linha().getByRole("switch")).toHaveAttribute("aria-checked", "false");
  await linha().getByRole("switch").click();
  await expect.poll(() => indisp("2026-12-14")).toEqual([]);
  await expect(linha().getByRole("switch")).toHaveAttribute("aria-checked", "true"); // espera a tela recarregar a semana antes de comparar
  await page.waitForTimeout(500);
  expect(desformatarEstado(await extrairDepois(page))).toEqual(ref<Record<string, EstadoCap>>("ref-admin.json")["14-12"]);
});

test("configuração TEMPORÁRIA (teclado): Tab até o interruptor, Espaço desliga, Enter religa", async ({ page }) => {
  const maq = await maqId("Rosqueadeira 3");
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  await expect(page.getByRole("button", { name: "Semana anterior" })).toBeVisible();
  const sw = page.getByRole("switch", { name: "Rosqueadeira 3: disponível nesta semana" });
  // chega por Tab a partir do interruptor anterior (ordem de leitura)
  // interruptor desabilitado (máquina em Parada) não recebe foco: parte do último HABILITADO antes do alvo
  const nomes = await page.getByRole("switch").evaluateAll((els) => els.map((e) => ((e as HTMLButtonElement).disabled ? null : e.getAttribute("aria-label"))));
  const i = nomes.indexOf("Rosqueadeira 3: disponível nesta semana");
  const anterior = nomes.slice(0, i).map((n, k) => (n ? k : -1)).filter((k) => k >= 0).pop()!;
  expect(anterior).toBeGreaterThanOrEqual(0);
  await page.getByRole("switch").nth(anterior).focus();
  await page.keyboard.press("Tab");
  await expect(sw).toBeFocused();
  await page.keyboard.press("Space");
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => indisp("2026-12-14")).toEqual([maq]);
  await page.keyboard.press("Enter");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => indisp("2026-12-14")).toEqual([]);
  // o campo do cadastro permanente também é alcançável por teclado
  const campo = page.getByLabel("Padrão de dias úteis por semana (semanas novas)");
  await campo.focus();
  await expect(campo).toBeFocused();
});

test("configuração TEMPORÁRIA (toque, 390 px): tocar desliga e religa", async ({ browser }) => {
  const maq = await maqId("Rosqueadeira 4");
  const { ctx, page } = await novaPagina(browser, "admin", { w: 390, h: 844 });
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  const sw = page.getByRole("switch", { name: "Rosqueadeira 4: disponível nesta semana" });
  await sw.scrollIntoViewIfNeeded();
  const caixa = await sw.boundingBox();
  expect(caixa!.height).toBeGreaterThanOrEqual(24);
  await sw.tap();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect.poll(() => indisp("2026-12-14")).toEqual([maq]);
  await sw.tap();
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await expect.poll(() => indisp("2026-12-14")).toEqual([]);
  // sem rolagem horizontal da página no celular
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  await ctx.close();
});

test("máquina em Parada aberta: interruptor desabilitado e desligado, com o aviso da Parada", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  const linha = page.getByTestId("cap-maquina").filter({ has: page.getByTestId("nome").getByText("Montagem 14 (Plug) — em Parada", { exact: true }) });
  await expect(linha).toHaveAttribute("title", /volta sozinha quando a Parada for encerrada/);
  await expect(linha.getByRole("switch")).toBeDisabled();
  await expect(linha.getByRole("switch")).toHaveAttribute("aria-checked", "false");
});

test("erro de carregamento: mensagem do hook aparece e a tela continua de pé", async ({ page }) => {
  await page.route(/\/rest\/v1\/fixed_costs/, (r) => r.fulfill({ status: 500, contentType: "application/json", body: JSON.stringify({ message: "falha simulada" }) }));
  await abrirCapacidade(page);
  await expect(page.getByTestId("cap-erro")).toHaveText(["Não foi possível carregar os custos."]);
  await expect(page.getByRole("button", { name: "Próxima semana" })).toBeVisible();
});

test("carregando: enquanto as previsões não chegam, a tela de carregamento do app aparece (sem números)", async ({ page }) => {
  await page.route(/\/rest\/v1\/previsoes/, async (r) => { await new Promise((ok) => setTimeout(ok, 6_000)); await r.continue().catch(() => undefined); });
  await page.goto("/capacidade");
  await page.waitForTimeout(2500);
  await expect(page.getByTestId("cap-numero")).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Capacidade semanal", level: 1 })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "Capacidade semanal", level: 1 })).toBeVisible({ timeout: 90_000 });
});

test("perfil sem a permissão capacidade continua bloqueado", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "usuario1");
  await page.goto("/capacidade");
  await expect(page.getByText(fs.readFileSync(path.join(PASTA_REF, "ref-acesso-usuario1.txt"), "utf8"))).toBeVisible({ timeout: 90_000 });
  await expect(page.getByRole("heading", { name: "Capacidade semanal", level: 1 })).toHaveCount(0);
  await ctx.close();
});

test("déficit × fora da alocação: a tela explica a sobreposição (refino)", async ({ page }) => {
  test.skip(!REFINO, "elemento novo do refino");
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  await expect(page.getByTestId("cap-numeros-nota")).toContainText("um produto com fluxo e nenhuma peça alocada conta em “Com déficit” e em “Fora da alocação”");
  await expect(page.getByTestId("cap-numero").filter({ hasText: "Com déficit" })).toContainText("faltou peça (parte ou tudo)");
  await expect(page.getByTestId("cap-numero").filter({ hasText: "Fora da alocação" })).toContainText("nenhuma peça alocada");
});

test("100% com sobrecarga (Etiquetar 21/12): o selo do motor continua, mas a tela explica — nunca '100%' + Sobrecarga + '0,0 h' sem explicar (refino 04/12)", async ({ browser }) => {
  test.skip(!REFINO, "elemento novo do refino");
  for (const [w, h, tema] of [[1920, 1080, "light"], [1366, 900, "dark"], [768, 1024, "light"], [390, 844, "light"]] as const) {
    const { ctx, page } = await novaPagina(browser, "admin", { w, h, tema });
    await abrirCapacidade(page);
    await avancarSemanas(page, 3);
    const etq = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Etiquetar", { exact: true }) });
    await expect(etq).toHaveAttribute("data-sobrecarga", "true"); // critério do motor (restante < 0) intacto
    await expect(etq.getByTestId("uso")).toHaveText(/34,9 h de 34,9 h · 100%/);
    await expect(etq.locator(".px-badge", { hasText: "Sobrecarga" })).toBeVisible();
    const exp = etq.getByTestId("cap-excesso");
    await expect(exp).toBeVisible();
    await expect(exp).toHaveText("No limite: menos de 1 s acima da capacidade. Arredondado, aparece como 100%.");
    await expect(exp).toHaveAttribute("data-no-limite", "true");
    // o aviso do topo marca a operação como "no limite"; a sobrecarga real (167%) continua com o excesso em horas
    await expect(page.locator(".pxcap-alerta-sobrecarga")).toContainText("Etiquetar (no limite), Rosquear + Parafusar");
    const rp = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Rosquear + Parafusar", { exact: true }) });
    await expect(rp.getByTestId("cap-excesso")).toHaveText("+67% acima da capacidade · 23,2 h a mais");
    // em nenhum lugar da página: "0,0 h a mais"
    expect(await page.getByTestId("capacidade-pagina").innerText()).not.toMatch(/0,0 h a mais/);
    // a sobreposição "Com déficit" × "Fora da alocação" continua indicada
    await expect(page.getByTestId("cap-numeros-nota")).toContainText("Podem se sobrepor");
    // explicação legível (contraste AA) e sem rolagem lateral
    const contraste = await exp.evaluate((el) => {
      const rgb = (c: string) => (c.match(/[\d.]+/g) || []).slice(0, 3).map(Number);
      const lum = (c: number[]) => { const [r, g, b] = c.map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
      let fundo: Element | null = el; let bg = "rgba(0, 0, 0, 0)";
      while (fundo && (bg === "rgba(0, 0, 0, 0)" || bg === "transparent")) { bg = getComputedStyle(fundo).backgroundColor; fundo = fundo.parentElement; }
      const a = lum(rgb(getComputedStyle(el).color)), b = lum(rgb(bg));
      return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    });
    expect(contraste, `contraste em ${w} ${tema}`).toBeGreaterThanOrEqual(4.5);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1), `sem rolagem lateral em ${w}`).toBe(true);
    await ctx.close();
  }
});
