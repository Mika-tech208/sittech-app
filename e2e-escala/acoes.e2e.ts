// AÇÕES que gravam, feitas PELA TELA (mesmos cliques antes e depois): gerar/regerar (409 do modo manual), troca de funcionários,
// tornar indisponível, liberar bloqueio manual e gerar PDF. No fim grava o dump normalizado do banco e o que a tela mostrou
// (resultados/gravacoes-<prefixo>.json) — a comparação antes × depois é feita por comparar-gravacoes.mjs.
// Pré-condição: banco recém-recriado (banco.sh). Cenário LEGADO durante o teste (grade clicável), restaurado no fim.
import fs from "node:fs";
import path from "node:path";
import { test, expect, novaPagina, abrirEscala, avancarSemanas, escolherDia, psql, psqlArquivo, PREFIXO, PASTA_RESULT, GATEWAY, senhaDeTeste } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });
const tela: Record<string, unknown> = {};
const linhaRecurso = (p: Page, nome: string) => p.locator('[data-testid="esc-recurso"], .stx-esc-painel .stx-esc-linha').filter({ has: p.getByText(nome, { exact: true }) });
// texto visível das mensagens SEM marcas só de apresentação (glifo aria-hidden e prefixo .px-sr-only do Alert do DS), iguais antes e depois
const mensagens = async (p: Page) => (await p.locator('[data-testid="esc-aviso"], .stx-esc-banner').evaluateAll((els) => els.map((e) => {
  const c = e.cloneNode(true) as HTMLElement; c.querySelectorAll('[aria-hidden="true"], .px-sr-only, [data-decorativo]').forEach((x) => x.remove());
  return (c.textContent ?? "").replace(/\s+/g, " ").trim();
}))).filter(Boolean);

test.beforeAll(() => { psqlArquivo("cenario-legado.sql"); });
test.afterAll(() => { psqlArquivo("restaurar-cenario.sql"); });

test("gerar/regerar pela tela: 409 do modo manual e mensagem exata; nada gravado", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirEscala(page);
  const botao = page.getByRole("button", { name: /^(Gerar escala|Regerar a partir do próximo período)$/ });
  const [resp] = await Promise.all([page.waitForResponse((r) => r.url().includes("/api/escala/gerar"), { timeout: 120_000 }), botao.click()]);
  expect(resp.status()).toBe(409);
  const corpo = await resp.json();
  expect(corpo.erro).toBe("Escala automática desativada (modo manual): o apontamento é manual e o motor não publica programação para o chão. Para gerar programação, a escala automática precisa ser religada por configuração.");
  await expect(page.getByText(corpo.erro).first()).toBeVisible();
  tela.gerar = { status: resp.status(), corpo, mensagens: await mensagens(page) };
  await ctx.close();
});

test("troca de funcionários num período futuro (07/12 M1): opções, bloqueio do revezamento e gravação", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirEscala(page);
  await avancarSemanas(page, 1);
  await escolherDia(page, "seg., 07/12");
  const linha = page.getByRole("row").filter({ has: page.getByText("Pessoa Sintética 01", { exact: true }) });
  await linha.getByRole("button").first().click();
  const sel = page.getByLabel("Trocar com");
  await expect(sel).toBeVisible();
  const opcoes = await sel.locator("option").evaluateAll((os) => os.map((o) => ({ texto: (o.textContent ?? "").trim(), desab: (o as HTMLOptionElement).disabled })));
  // a ordem das opções segue a ordem em que o banco devolve as alocações (sem ORDER BY, pré-existente): ordena para comparar e escolher sempre a mesma
  opcoes.sort((x, y) => (x.texto === "Selecione…" ? -1 : y.texto === "Selecione…" ? 1 : x.texto.localeCompare(y.texto, "pt-BR", { numeric: true })));
  const alvo = opcoes.find((o, i) => i > 0 && !o.desab)!;
  await sel.selectOption({ label: alvo.texto });
  // motivo curto: botão continua desabilitado (mín. 3 caracteres)
  await page.getByLabel("Motivo da troca (obrigatório)").fill("ab");
  const trocar = page.getByRole("button", { name: "Trocar", exact: true });
  const desabCurto = await trocar.isDisabled();
  await page.getByLabel("Motivo da troca (obrigatório)").fill("teste e2e fase 6");
  await trocar.click();
  await expect(page.getByText("Troca salva.").first()).toBeVisible({ timeout: 60_000 });
  tela.troca = { opcoes, escolhida: alvo.texto, desabCurto, mensagens: await mensagens(page) };
  await ctx.close();
});

test("tornar indisponível (Embalagem 17) e liberar bloqueio manual (Etiquetadora 15)", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirEscala(page);
  await linhaRecurso(page, "Embalagem 17").getByRole("button", { name: "Tornar indisponível" }).click();
  await page.getByLabel("Motivo", { exact: true }).selectOption("falta_material");
  await page.getByLabel("Observação (opcional)").fill("teste e2e fase 6");
  await page.getByRole("button", { name: "Tornar indisponível", exact: true }).last().click();
  await expect(page.getByText("Recurso indisponível — períodos futuros recalculados.").first()).toBeVisible({ timeout: 60_000 });
  const aposBloqueio = await mensagens(page);
  await linhaRecurso(page, "Etiquetadora 15").getByRole("button", { name: "Liberar bloqueio manual" }).click();
  await expect(page.getByText("Recurso liberado — volta a participar do próximo período não iniciado.").first()).toBeVisible({ timeout: 60_000 });
  tela.recursos = { aposBloqueio, aposLiberar: await mensagens(page), linhaEmbalagem: (await linhaRecurso(page, "Embalagem 17").innerText()).replace(/\s+/g, " ").trim() };
  await ctx.close();
});

test("gerar PDF (Escala planejada): resposta, nome do arquivo e PDF válido", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "admin");
  await abrirEscala(page);
  await page.getByRole("button", { name: /^GERAR PDF/ }).click();
  const gerar = page.getByRole("button", { name: /^Escala planejada \(nova versão v\d+\)$/ });
  await expect(gerar).toBeEnabled({ timeout: 60_000 });
  const textoModal = (await page.getByRole("dialog", { name: "Relatórios em PDF" }).innerText()).replace(/\s+/g, " ").trim();
  const [resp, download] = await Promise.all([
    page.waitForResponse((r) => r.url().endsWith("/api/escala/relatorios") && r.request().method() === "POST", { timeout: 120_000 }),
    page.waitForEvent("download", { timeout: 120_000 }),
    gerar.click(),
  ]);
  const corpo = await resp.json();
  const bytes = fs.readFileSync((await download.path())!);
  expect(bytes.subarray(0, 5).toString()).toBe("%PDF-");
  const [download2] = await Promise.all([page.waitForEvent("download"), page.getByRole("button", { name: "Baixar PDF" }).first().click()]);
  tela.pdf = {
    status: resp.status(), status_relatorio: corpo.status, versao: corpo.versao, nomeServidor: corpo.nomeArquivo,
    nomeAoGerar: download.suggestedFilename(), nomeNaLista: download2.suggestedFilename(), textoModalAntes: textoModal.replace(/\d{2}\/\d{2}\/\d{4} às \d{2}:\d{2}/g, "<data>"),
  };
  await page.getByRole("button", { name: "Fechar", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Relatórios em PDF" })).toHaveCount(0);
  await ctx.close();
});

test("fechamento / confirmação / reabertura (API do Apontamento): respostas por perfil", async ({ request }) => {
  const token = async (email: string) => (await (await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: senhaDeTeste() }) })).json()).access_token as string;
  const r: Record<string, unknown> = {};
  for (const [perfil, email] of [["admin", "admin1@e2e.invalid"], ["escala", "escala@e2e.invalid"], ["semperm", "semperm@e2e.invalid"]] as const) {
    const h = { authorization: `Bearer ${await token(email)}` };
    const abrir = await request.post("/api/escala/fechamento/abrir", { headers: h, data: { data: "2026-12-01", periodo_id: "m2" } });
    const confirmar = await request.post("/api/escala/fechamento/confirmar", { headers: h, data: { data: "2026-12-01", periodo_id: "m2" } });
    const reabrir = await request.post("/api/escala/fechamento/reabrir", { headers: h, data: { data: "2026-12-01", periodo_id: "m2", motivo: "teste e2e" } });
    const selo = await request.get("/api/escala/fechamento/selo", { headers: h });
    r[perfil] = { abrir: abrir.status(), confirmar: confirmar.status(), reabrir: reabrir.status(), selo: [selo.status(), await selo.json().catch(() => null)],
      corpoAbrir: await abrir.json().catch(() => null) };
  }
  tela.fechamento = r;
});

test("dump normalizado das gravações", async () => {
  const dump = JSON.parse(psqlArquivo("dump-gravacoes.sql"));
  fs.mkdirSync(PASTA_RESULT, { recursive: true });
  fs.writeFileSync(path.join(PASTA_RESULT, `gravacoes-${PREFIXO}.json`), JSON.stringify({ banco: dump, tela }, null, 2));
  expect(psql("select count(*) from escala_relatorios where semana_inicio = '2026-11-30'").trim()).toBe("1");
});
