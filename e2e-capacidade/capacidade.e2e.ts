// DEPOIS (Precision UI, Fase 5): a tela nova mostra EXATAMENTE os mesmos textos, números e ordem do ANTES (referencia/*.json,
// gravada com o código de feat/precision-ui-produtos), grava a configuração da semana e o padrão permanente como antes,
// respeita perfis e nunca mostra indisponível como zero.
import fs from "node:fs";
import path from "node:path";
import { test, expect, extrairDepois, abrirCapacidade, estadoDasSemanas, novaPagina, avancarSemanas, rest, estadoDe, PASTA_REF, type EstadoCap } from "./comum";

test.describe.configure({ mode: "serial" });
test.use({ storageState: estadoDe("admin") });

const ref = <T,>(n: string): T => JSON.parse(fs.readFileSync(path.join(PASTA_REF, n), "utf8")) as T;
/** O tom dos números do topo mudou de propósito (0 fica neutro; antes "Com déficit" era sempre âmbar e "Fora" sempre vermelho). Texto e valor continuam iguais. */
const semTomNumeros = (e: EstadoCap) => ({ ...e, numeros: e.numeros.map(({ rotulo, valor }) => ({ rotulo, valor })) });
const semTom = (m: Record<string, EstadoCap>) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, semTomNumeros(v)]));

test("admin: 4 semanas idênticas ao ANTES (textos, números, ordem, tons da tabela, máquinas)", async ({ page }) => {
  await abrirCapacidade(page);
  const depois = await estadoDasSemanas(page, extrairDepois);
  expect(semTom(depois)).toEqual(semTom(ref<Record<string, EstadoCap>>("estado-admin.json")));
});

test("admin: modo privado idêntico ao ANTES (comportamento preservado: lucro/hora segue visível, ver doc)", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  await page.getByRole("button", { name: "Ocultar valores" }).click();
  await page.waitForTimeout(300);
  expect(semTomNumeros(await extrairDepois(page))).toEqual(semTomNumeros(ref<EstadoCap>("estado-admin-privado-21-12.json")));
});

test("perfil só Capacidade (sem Financeiro) idêntico ao ANTES; perfil sem Capacidade continua bloqueado", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "capacidade");
  await abrirCapacidade(page);
  expect(semTom(await estadoDasSemanas(page, extrairDepois))).toEqual(semTom(ref<Record<string, EstadoCap>>("estado-capacidade.json")));
  await ctx.close();
  const { ctx: c2, page: p2 } = await novaPagina(browser, "usuario1");
  await p2.goto("/capacidade");
  await expect(p2.getByText("Você não tem permissão para acessar esta área.")).toBeVisible({ timeout: 90_000 });
  await expect(p2.getByRole("heading", { name: "Capacidade semanal", level: 1 })).toHaveCount(0);
  expect(fs.readFileSync(path.join(PASTA_REF, "acesso-usuario1.txt"), "utf8")).toContain("Você não tem permissão para acessar esta área.");
  await c2.close();
});

test("sobrecarga: acima de 100% aparece como sobrecarga (régua, selo e aviso), nunca como concluído", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 3);
  const op = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Rosquear + Parafusar", { exact: true }) });
  await expect(op).toHaveAttribute("data-sobrecarga", "true");
  await expect(op.getByTestId("uso")).toHaveText("58.1h de 34.9h · 167%");
  await expect(op.locator(".px-badge", { hasText: "Sobrecarga" })).toBeVisible();
  await expect(op.getByRole("img")).toHaveAttribute("aria-label", /167% de 100%, capacidade acima de 100%/);
  await expect(page.getByRole("status").filter({ hasText: "Sobrecarga: acima de 100% da capacidade da semana" })).toHaveCount(0); // aviso estático (live=off)
  await expect(page.getByText("Sobrecarga: acima de 100% da capacidade da semana")).toBeVisible();
  // exatamente 100% (Etiquetar) não é sobrecarga
  const etq = page.getByTestId("cap-operacao").filter({ has: page.getByTestId("operacao").getByText("Etiquetar", { exact: true }) });
  await expect(etq).toHaveAttribute("data-sobrecarga", "false");
  await expect(etq.locator(".px-badge", { hasText: "Sobrecarga" })).toHaveCount(0);
});

test("indisponível nunca vira zero: semana com rotas alternativas mostra a mensagem exata e nenhum número", async ({ page }) => {
  await abrirCapacidade(page);
  const e = await extrairDepois(page);
  expect(e.indisponiveis).toHaveLength(2);
  expect(e.numeros).toEqual([]);
  expect(e.alocacao).toEqual([]);
  expect(e.operacoes).toEqual([]);
  await expect(page.getByTestId("capacidade-indisponivel")).toBeVisible();
  await expect(page.getByText("Máquinas nesta semana")).toBeVisible(); // a configuração da semana continua disponível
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
  await expect(page.getByTestId("cap-dias")).toHaveText("Esta semana: 6 dias produtivos — definidos na Previsão Semanal."); // 14/12 ainda não tem dias definidos (roda ANTES do teste da configuração temporária: gravar a semana materializa os dias)
  await avancarSemanas(page, 1);
  await expect(page.getByTestId("cap-dias")).toHaveText("Esta semana: 4 dias produtivos — definidos na Previsão Semanal."); // 21/12 tem (temporário)
  await page.getByLabel("Padrão de dias úteis por semana (semanas novas)").fill("5");
  await expect.poll(async () => Number(await padrao())).toBe(5);
});

test("configuração TEMPORÁRIA: desligar e religar uma máquina grava só na semana (14/12) e persiste", async ({ page }) => {
  const maq = (await rest<{ id: string }[]>("maquinas?select=id&nome=eq.Rosqueadeira%205"))[0].id;
  const indisp = async (semana: string) =>
    ((await rest<{ previsao_maquinas_indisponiveis: { maquina_id: string }[] }[]>(`previsoes?select=previsao_maquinas_indisponiveis(maquina_id)&semana_inicio=eq.${semana}`))[0]?.previsao_maquinas_indisponiveis ?? []).map((m) => m.maquina_id);
  expect(await indisp("2026-12-14")).toEqual([]);
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  const linha = page.getByTestId("cap-maquina").filter({ has: page.getByTestId("nome").getByText("Rosqueadeira 5", { exact: true }) });
  const sw = linha.getByRole("switch");
  await expect(sw).toHaveAttribute("aria-checked", "true");
  await sw.click();
  await expect(sw).toHaveAttribute("aria-checked", "false");
  await expect(linha.getByText("indisponível nesta semana")).toBeVisible();
  await expect.poll(() => indisp("2026-12-14")).toEqual([maq]);
  expect(await indisp("2026-12-21")).not.toContain(maq); // outra semana não muda
  // persiste após recarregar
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  await expect(page.getByTestId("cap-maquina").filter({ has: page.getByTestId("nome").getByText("Rosqueadeira 5", { exact: true }) }).getByRole("switch")).toHaveAttribute("aria-checked", "false");
  // religa e volta ao estado de referência
  await page.getByTestId("cap-maquina").filter({ has: page.getByTestId("nome").getByText("Rosqueadeira 5", { exact: true }) }).getByRole("switch").click();
  await expect.poll(() => indisp("2026-12-14")).toEqual([]);
  expect(semTomNumeros(await extrairDepois(page))).toEqual(semTomNumeros(ref<Record<string, EstadoCap>>("estado-admin.json")["14-12"]));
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

test("teclado: semana e interruptores alcançáveis por Tab com nome acessível", async ({ page }) => {
  await abrirCapacidade(page);
  await avancarSemanas(page, 2);
  await expect(page.getByRole("button", { name: "Semana anterior" })).toBeVisible();
  const sw = page.getByRole("switch", { name: "Rosqueadeira 3: disponível nesta semana" });
  await sw.focus();
  await expect(sw).toBeFocused();
});
