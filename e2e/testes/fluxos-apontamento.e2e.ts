// Fluxos que GRAVAM no Apontamento (software original) — só no banco anonimizado sittech_e2e.
// Roda em desktop e tablet (cada projeto usa uma máquina diferente para não depender da ordem).
// O banco é recriado por e2e/ambiente/resetar.ps1 antes da rodada completa.
import { test, expect } from "./fixtures";
import { consultar, tokenDe, pushesRecebidos, logGateway, limparLogGateway } from "../ambiente/ambiente";
import type { Page } from "@playwright/test";

const DATA = "2026-12-01";

async function abrirPeriodoM2(p: Page) {
  await p.getByRole("button", { name: "Outro período" }).click();
  await p.locator("select").last().selectOption({ label: "M2 · 08:48–10:24" });
  await p.getByRole("button", { name: "Ver este período" }).click();
  await expect(p.getByRole("button", { name: "Voltar para período atual" })).toBeVisible();
}
type Apont = { id: string; quantidade_produzida: number; quantidade_refugo: number; status: string; maquina_id: string; periodo_id: string; data: string };

test("registrar apontamento com refugo (retroativo 01/12 M2) grava produção e refugo", async ({ abrirComo }, info) => {
  const maquina = info.project.name.startsWith("tablet") ? "Rosqueadeira 5" : "Rosqueadeira 3";
  const [maq] = await consultar<{ id: string }[]>(`maquinas?select=id&nome=eq.${encodeURIComponent(maquina)}`);
  const antes = await consultar<Apont[]>(`apontamentos_producao?select=id&data=eq.${DATA}&periodo_id=eq.m2&maquina_id=eq.${maq.id}`);

  const p = await abrirComo("supervisao_ausencias", "/producao-real");
  await abrirPeriodoM2(p);
  await p.getByRole("button", { name: new RegExp(`^${maquina}`) }).click();
  await expect(p.getByText("O que aconteceu neste período?")).toBeVisible();
  await p.getByRole("button", { name: "Registrar produção" }).click();
  const selects = p.locator(".stx-ap-select");
  await expect(selects.first().locator("option").nth(1)).toBeAttached();
  await selects.nth(0).selectOption({ index: 1 });
  await selects.nth(1).selectOption({ index: 1 });
  const numeros = p.locator("input.stx-ap-input[type=number]");
  await numeros.nth(0).fill("123");
  await numeros.nth(1).fill("7");
  await p.getByRole("button", { name: "Salvar apontamento" }).click();
  await expect(p.getByText("Performance").first()).toBeVisible();

  const depois = await consultar<Apont[]>(`apontamentos_producao?select=id,quantidade_produzida,quantidade_refugo,status,periodo_id,data&data=eq.${DATA}&periodo_id=eq.m2&maquina_id=eq.${maq.id}&order=criado_em.desc`);
  expect(depois.length, "uma linha nova").toBe(antes.length + 1);
  expect({ ...depois[0], id: "-" }).toEqual({ id: "-", quantidade_produzida: 123, quantidade_refugo: 7, status: "produzindo", periodo_id: "m2", data: DATA });
  // o tile passa a mostrar a máquina como apontada
  await p.getByRole("button", { name: "Ver todas" }).click().catch(() => {});
  await expect(p.getByRole("button", { name: new RegExp(`^${maquina}.*APONTADO`) })).toBeVisible();
});

// Após a correção autorizada em 02/12/2026 (fix/permissoes-ui-apontamento): a interface usa o MESMO critério da RPC
// excluir_apontamento_producao (admin ou producao_real_historico). O banco não foi alterado.
async function abrirResumoM1(p: Page, maquina: string) {
  await p.getByRole("button", { name: "Outro período" }).click();
  await p.locator("select").last().selectOption({ label: "M1 · 07:12–08:48" });
  await p.getByRole("button", { name: "Ver este período" }).click();
  await p.getByRole("button", { name: new RegExp(`^${maquina}`) }).click();
  await expect(p.getByRole("button", { name: "Fechar" }).first()).toBeVisible();
}

test("excluir apontamento: supervisão sem 'histórico' não vê o botão; o servidor continua recusando", async ({ abrirComo, request }) => {
  test.skip(test.info().project.name.startsWith("tablet"), "uma vez basta");
  const p = await abrirComo("supervisao_fechamento", "/producao-real");
  await abrirResumoM1(p, "Rosqueadeira 4");
  await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible(); // o resto do resumo continua igual
  await expect(p.getByRole("button", { name: "Excluir apontamento" })).toHaveCount(0);
  // proteção do servidor intacta: a mesma RPC chamada direto continua recusada
  const [maq] = await consultar<{ id: string }[]>("maquinas?select=id&nome=eq.Rosqueadeira%204");
  const [ap] = await consultar<Apont[]>(`apontamentos_producao?select=id&data=eq.${DATA}&periodo_id=eq.m1&maquina_id=eq.${maq.id}`);
  const t = await tokenDe("usuario2@e2e.invalid");
  const r = await request.post("http://127.0.0.1:54321/rest/v1/rpc/excluir_apontamento_producao", {
    headers: { authorization: `Bearer ${t}`, apikey: t, "content-type": "application/json" }, data: { p_apontamento_id: ap.id },
  });
  expect(r.ok(), "RPC recusa sem producao_real_historico").toBe(false);
  expect((await consultar<Apont[]>(`apontamentos_producao?select=id&id=eq.${ap.id}`)).length, "nada apagado").toBe(1);
});

test("excluir apontamento: administrador vê o botão e a exclusão é gravada", async ({ abrirComo }) => {
  test.skip(test.info().project.name.startsWith("tablet"), "uma vez basta");
  const [maq] = await consultar<{ id: string }[]>("maquinas?select=id&nome=eq.Rosqueadeira%206");
  const [ap] = await consultar<Apont[]>(`apontamentos_producao?select=id&data=eq.${DATA}&periodo_id=eq.m1&maquina_id=eq.${maq.id}`);
  // Histórico conferido SEM ler o conteúdo (V15 revoga o SELECT de dados_anteriores/dados_novos, onde está o preço):
  // antes da exclusão, as linhas ligadas ao apontamento; depois, a FK vira nula e surge a linha da exclusão, gravada
  // pelo admin a partir deste instante.
  const [{ id: adminId }] = await consultar<{ id: string }[]>("usuarios?select=id&email=eq.admin1%40e2e.invalid");
  const ligadasAntes = (await consultar<{ id: string }[]>(`apontamento_producao_historico?select=id&apontamento_id=eq.${ap.id}`)).map((h) => h.id);
  const desde = new Date(Date.now() - 2_000).toISOString();
  const p = await abrirComo("admin", "/producao-real");
  await abrirResumoM1(p, "Rosqueadeira 6");
  await p.getByRole("button", { name: "Excluir apontamento" }).click();
  const [resp] = await Promise.all([
    p.waitForResponse((r) => r.url().includes("/rpc/excluir_apontamento_producao")),
    p.getByRole("button", { name: "Sim, excluir apontamento" }).click(),
  ]);
  expect(resp.ok()).toBe(true);
  await expect.poll(async () => (await consultar<Apont[]>(`apontamentos_producao?select=id&id=eq.${ap.id}`)).length).toBe(0);
  // a FK do histórico vira nula ao apagar (o id do apontamento fica só dentro do jsonb, que não é mais legível)
  expect((await consultar<{ id: string }[]>(`apontamento_producao_historico?select=id&apontamento_id=eq.${ap.id}`)).length, "histórico desligado do apontamento apagado").toBe(0);
  const novas = await consultar<{ id: string }[]>(`apontamento_producao_historico?select=id&apontamento_id=is.null&alterado_por=eq.${adminId}&alterado_em=gte.${encodeURIComponent(desde)}`);
  expect(novas.filter((h) => !ligadasAntes.includes(h.id)).length, "exclusão pela tela deixa histórico").toBeGreaterThan(0);
  const ligadasDepois = await consultar<{ id: string }[]>(`apontamento_producao_historico?select=id&apontamento_id=is.null&id=in.(${["00000000-0000-0000-0000-000000000000", ...ligadasAntes].join(",")})`);
  expect(ligadasDepois.length, "o histórico anterior do apontamento é preservado").toBe(ligadasAntes.length);
});

test("push simulado: aviso de ocorrência chega ao servidor e NADA sai da máquina", async ({ request }) => {
  test.skip(test.info().project.name.startsWith("tablet"), "uma vez basta");
  await limparLogGateway();
  const [oc] = await consultar<{ id: string }[]>("ocorrencias_maquina?select=id&order=criado_em.desc&limit=1");
  const t = await tokenDe("usuario1@e2e.invalid");
  const r = await request.post("/api/push/notify-ocorrencia", { headers: { authorization: `Bearer ${t}` }, data: { ocorrencia_id: oc.id, evento: "aberta" } });
  // Comportamento atual sem chaves VAPID (ambiente local): o servidor aborta o envio antes de qualquer rede.
  expect(JSON.stringify({ status: r.status(), corpo: await r.text() }, null, 2)).toMatchSnapshot("push-sem-vapid.json");
  expect(await pushesRecebidos()).toEqual([]);
  expect(await consultar("push_subscriptions?select=id"), "nenhuma assinatura real no banco de teste").toEqual([]);
  const log = await logGateway();
  expect(log.every((l) => l.u.startsWith("/rest/v1") || l.u.startsWith("/auth/v1") || l.u.startsWith("/__"))).toBe(true);
});
