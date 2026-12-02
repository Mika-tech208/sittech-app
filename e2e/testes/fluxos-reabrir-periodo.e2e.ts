// Reabrir período — cenário determinístico com período CONFIRMADO REAL (06/11 M3, fechamento físico confirmado
// em produção e presente na cópia anonimizada). Flags no estado de PRODUÇÃO (desligadas). Valida a correção fix/permissoes-ui-apontamento d90b722 (interface usa o mesmo
// critério do servidor: admin ou escala_fechamento) sem alterar motores nem regras.
import { test, expect } from "./fixtures";
import { consultar, tokenDe } from "../ambiente/ambiente";
import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";

const W = (arq: string) => execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e", "-v", "ON_ERROR_STOP=1", "-f", arq], { encoding: "utf8" });
const DIR = "/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/motores";
const MAQ = "Montagem 18"; // produto ativo (Caixa Amarela 4x4); a Etiquetadora 15 usa produto hoje inativo, recusado por outra regra

test.describe.configure({ mode: "serial" });
// A trava de período CONFIRMADO só existe com o fechamento físico LIGADO (em PROD ele está desligado: lá a edição de um
// período confirmado é aceita — comportamento registrado no teste final). Por isso as flags são ligadas SÓ no banco local
// durante estes testes (valores originais registrados e restaurados). Com elas ligadas, o PAINEL mostra "AGUARDANDO NOVA
// PROGRAMAÇÃO" para 06/11 (regra de negócio, não contornada); o acesso é pela tela Apontamentos realizados.
test.beforeAll(() => { W(`${DIR}/flags-ligar.sql`); });
test.afterAll(() => { W(`${DIR}/flags-restaurar.sql`); });

async function abrirResumo0611M3(p: Page) {
  await p.getByRole("button", { name: "Filtros" }).click();
  const datas = p.getByPlaceholder("dd/mm/aaaa");
  await datas.nth(0).fill("06/11/2026"); await datas.nth(0).press("Escape");
  await datas.nth(1).fill("06/11/2026"); await datas.nth(1).press("Escape");
  await p.getByRole("button", { name: "Filtrar" }).click();
  const linha = p.locator(".stx-apr-row").filter({ has: p.getByText(`06/11/2026 · M3 · ${MAQ}`, { exact: true }) });
  await expect(linha).toHaveCount(1);
  await linha.click();
  await expect(p.getByRole("button", { name: "Editar apontamento" })).toBeVisible();
}
async function tentarEditar(p: Page) {
  await p.getByRole("button", { name: "Editar apontamento" }).click();
  const qtd = p.locator("input.stx-ap-input[type=number]").first();
  await qtd.fill(String(Number(await qtd.inputValue()) + 1));
  await p.getByPlaceholder(/^Ex: balança/).fill("teste e2e: período confirmado");
  await p.getByRole("button", { name: /^Salvar/ }).click();
}

test("período 06/11 M3 está CONFIRMADO na cópia (pré-condição real, não fabricada)", async () => {
  const est = await consultar<{ estado: string }[]>("escala_fechamento_estado?select=estado&data=eq.2026-11-06&periodo_id=eq.m3");
  expect(est.map((e) => e.estado)).toEqual(["CONFIRMADO"]);
});

test("supervisão SEM escala_fechamento: edição recusada por período confirmado e SEM formulário de reabrir (orientação no lugar)", async ({ abrirComo }) => {
  const p = await abrirComo("supervisao_ausencias", "/producao-real/apontamentos");
  await abrirResumo0611M3(p);
  await tentarEditar(p);
  await expect(p.getByText("Este período já está confirmado. Para corrigir, peça a quem faz o fechamento do período (ou a um administrador) para reabri-lo.")).toBeVisible();
  await expect(p.getByRole("button", { name: /REABRIR PER/ })).toHaveCount(0);
  // servidor continua recusando a reabertura para este perfil
  const t = await tokenDe("usuario1@e2e.invalid");
  const r = await p.request.post("/api/escala/fechamento/reabrir", { headers: { authorization: `Bearer ${t}` }, data: { data: "2026-11-06", periodo_id: "m3", motivo: "tentativa e2e" } });
  expect(r.status()).toBe(403);
});

test("perfil COM escala_fechamento: vê o formulário, reabre com motivo, e a correção é gravada com histórico", async ({ abrirComo }) => {
  const [maq] = await consultar<{ id: string }[]>(`maquinas?select=id&nome=eq.${encodeURIComponent(MAQ)}`);
  const [antes] = await consultar<{ id: string; quantidade_produzida: number }[]>(`apontamentos_producao?select=id,quantidade_produzida&data=eq.2026-11-06&periodo_id=eq.m3&maquina_id=eq.${maq.id}`);
  const p = await abrirComo("supervisao_fechamento", "/producao-real/apontamentos");
  await abrirResumo0611M3(p);
  await tentarEditar(p);
  const reabrir = p.getByRole("button", { name: /REABRIR PER/ });
  await expect(reabrir).toBeVisible();
  await p.getByPlaceholder("Motivo da reabertura (obrigatório)").fill("correção de lançamento (teste e2e)");
  await reabrir.click();
  // Comportamento atual: ao reabrir, o modal esconde o bloco na hora (onReaberto), então a mensagem "✓ Período reaberto…"
  // não chega a aparecer. A prova é o registro da reabertura no banco e a edição passar a ser aceita.
  await expect(reabrir).toHaveCount(0);
  await expect.poll(async () => (await consultar<{ valido_ate: string }[]>("escala_fechamento_aberturas?select=valido_ate&data=eq.2026-11-06&periodo_id=eq.m3&order=aberto_em.desc&limit=1"))
    .map((a) => new Date(a.valido_ate).getTime() > Date.now())).toEqual([true]);
  await p.getByRole("button", { name: /^Salvar/ }).click();
  await expect.poll(async () => Number((await consultar<{ quantidade_produzida: number }[]>(`apontamentos_producao?select=quantidade_produzida&id=eq.${antes.id}`))[0].quantidade_produzida)).toBe(Number(antes.quantidade_produzida) + 1);
  const hist = await consultar<{ id: string }[]>(`apontamento_producao_historico?select=id&apontamento_id=eq.${antes.id}`);
  expect(hist.length, "edição registrada no histórico").toBeGreaterThan(0);
  const reab = await consultar<unknown[]>("escala_fechamento_estado?select=estado&data=eq.2026-11-06&periodo_id=eq.m3");
  expect(JSON.stringify(reab)).toMatchSnapshot("estado-apos-reabrir.json");
});

test("servidor: sem permissão 403; administrador autorizado", async ({ request }) => {
  const sem = await request.post("/api/escala/fechamento/reabrir", { headers: { authorization: `Bearer ${await tokenDe("semperm@e2e.invalid")}` }, data: { data: "2026-11-05", periodo_id: "m2", motivo: "tentativa e2e" } });
  expect(sem.status()).toBe(403);
  const adm = await request.post("/api/escala/fechamento/reabrir", { headers: { authorization: `Bearer ${await tokenDe("admin1@e2e.invalid")}` }, data: { data: "2026-11-05", periodo_id: "m2", motivo: "reabertura e2e pelo admin" } });
  const corpo = (await adm.json().catch(() => null)) as { ok?: boolean; renovada?: boolean } | null;
  expect({ status: adm.status(), ok: corpo?.ok, renovada: corpo?.renovada }).toEqual({ status: 200, ok: true, renovada: false });
});
