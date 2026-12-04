// Frente E — fluxos que GRAVAM. Banco recriado no início (cópia + semente da Fase 6); cada fluxo registra as chamadas de escrita do
// navegador (REST/RPC/API, corpo e status), a diferença normalizada do banco inteiro antes × depois do fluxo e o retrato da tela.
import type { Page, Browser } from "@playwright/test";
import {
  test, expect, novaPagina, abrir, retrato, gravarRetrato, recriarBanco, despejarBanco, diferencaBanco,
  gravarChamadas, normalizarChamadas, uuidsDe, filtrarDatas, type PerfilId,
} from "./comum";

test.describe.configure({ mode: "serial" });
let conhecidos = new Set<string>();
test.beforeAll(async () => { await recriarBanco("semente-op.sql"); conhecidos = uuidsDe(despejarBanco()); });

async function fluxo(browser: Browser, nome: string, perfil: PerfilId, rota: string, pronto: string | undefined, acao: (p: Page) => Promise<unknown>) {
  const { ctx, page } = await novaPagina(browser, perfil);
  page.on("dialog", (d) => void d.accept());
  await abrir(page, rota, pronto);
  await page.waitForTimeout(1500);
  const antes = despejarBanco();
  const chamadas = gravarChamadas(page);
  const extra = await acao(page);
  await page.waitForTimeout(3000);
  const depois = despejarBanco();
  const tela = await retrato(page);
  gravarRetrato(`gravacoes/${nome}`, { chamadas: normalizarChamadas(chamadas, conhecidos), banco: diferencaBanco(antes, depois, conhecidos), tela, extra: extra ?? null });
  await ctx.close();
}
const modal = (p: Page) => p.locator(".stx-ap-modal-card").last();
const campo = (p: Page, rotulo: string) => modal(p).locator(".stx-ap-field", { has: p.locator("label", { hasText: rotulo }) }).locator("input, textarea, select").first();

// ---------------- Apontamentos realizados ----------------
test("01 editar produção", async ({ browser }) => {
  await fluxo(browser, "01-realizados-editar-producao", "admin", "/producao-real/apontamentos", ".stx-apr-row", async (p) => {
    await filtrarDatas(p, "01/12/2026", "01/12/2026");
    await p.locator(".stx-apr-row").filter({ has: p.locator(".estado-produzindo") }).first().click();
    await p.getByRole("button", { name: "Editar apontamento" }).click();
    await p.waitForTimeout(1500);
    const q = modal(p).locator('input[type="number"]').first();
    await q.fill(String(Number(await q.inputValue()) + 7));
    await campo(p, "Motivo da alteração").fill("correção e2e fase 7");
    await modal(p).getByRole("button", { name: "Salvar alterações" }).click();
  });
});
test("02 editar sem produção", async ({ browser }) => {
  await fluxo(browser, "02-realizados-editar-sem-producao", "admin", "/producao-real/apontamentos", ".stx-apr-row", async (p) => {
    await filtrarDatas(p, "01/12/2026", "01/12/2026");
    await p.locator(".stx-apr-row").filter({ has: p.locator(".estado-sem_producao") }).first().click();
    await p.getByRole("button", { name: "Editar apontamento" }).click();
    await modal(p).locator(".stx-ap-motivo-btn").first().click();
    await campo(p, "Motivo da alteração").fill("motivo e2e fase 7");
    await modal(p).getByRole("button", { name: "Salvar alterações" }).click();
  });
});
test("03 transformar sem produção em produção (operador A)", async ({ browser }) => {
  await fluxo(browser, "03-realizados-converter", "operadorA", "/producao-real/apontamentos", ".stx-apr-row", async (p) => {
    await filtrarDatas(p, "01/12/2026", "01/12/2026");
    await p.locator(".stx-apr-row").filter({ has: p.locator(".estado-sem_producao") }).first().click();
    await p.getByRole("button", { name: "Transformar em produção realizada" }).or(p.getByRole("button", { name: "Editar apontamento" })).first().click();
    if (await p.getByRole("button", { name: "Na verdade houve produção neste período →" }).count()) await p.getByRole("button", { name: "Na verdade houve produção neste período →" }).click();
    await p.waitForTimeout(1500);
    const sels = modal(p).locator("select");
    for (let i = 0; i < await sels.count(); i++) if (!(await sels.nth(i).inputValue())) await sels.nth(i).selectOption({ index: 1 });
    await p.waitForTimeout(800);
    await modal(p).locator('input[type="number"]').first().fill("33");
    await campo(p, "Motivo da alteração").fill("conversão e2e");
    await modal(p).getByRole("button", { name: "Salvar alterações" }).click();
  });
});
test("04 excluir apontamento (admin)", async ({ browser }) => {
  await fluxo(browser, "04-realizados-excluir", "admin", "/producao-real/apontamentos", ".stx-apr-row", async (p) => {
    await filtrarDatas(p, "01/12/2026", "01/12/2026");
    await p.locator(".stx-apr-row").filter({ has: p.locator(".estado-produzindo") }).nth(1).click();
    await p.getByRole("button", { name: "Excluir apontamento" }).click();
    await p.getByRole("button", { name: "Sim, excluir apontamento" }).click();
  });
});
for (const [n, perfil] of [["05", "operadorB"], ["06", "operadorA"]] as const) {
  test(`${n} período confirmado 06/11 M3 — ${perfil}`, async ({ browser }) => {
    await fluxo(browser, `${n}-realizados-periodo-confirmado-${perfil}`, perfil, "/producao-real/apontamentos", ".stx-apr-row", async (p) => {
      await filtrarDatas(p, "06/11/2026", "06/11/2026", "M3");
      // Montagem 19: produto ATIVO (nas máquinas com produto inativo a edição para antes, em "Este produto está inativo.")
      await p.locator(".stx-apr-row").filter({ has: p.locator(".estado-produzindo") }).filter({ hasText: "Montagem 19" }).first().click();
      await p.getByRole("button", { name: "Editar apontamento" }).click();
      await p.waitForTimeout(1500);
      const q = modal(p).locator('input[type="number"]').first();
      await q.fill(String(Number(await q.inputValue()) + 1));
      await campo(p, "Motivo da alteração").fill("ajuste e2e período confirmado");
      await modal(p).getByRole("button", { name: "Salvar alterações" }).click();
      await p.waitForTimeout(2500);
      const recusa = await retrato(p);
      if (await p.getByRole("button", { name: "REABRIR PERÍODO" }).count()) {
        await modal(p).locator("textarea, input[type=text]").last().fill("reabertura e2e fase 7");
        await p.getByRole("button", { name: "REABRIR PERÍODO" }).click();
        await p.waitForTimeout(2500);
        await modal(p).getByRole("button", { name: "Salvar alterações" }).click();
      }
      return { recusa };
    });
  });
}

// ---------------- Faltas e Ausências ----------------
async function abrirRegistrar(p: Page, tipo: string, funcionario = 2) {
  await p.getByRole("button", { name: "+ Registrar ausência" }).click();
  await modal(p).locator("select").first().selectOption({ index: funcionario });
  await modal(p).locator("select").nth(1).selectOption(tipo);
}
test("07 registrar falta (1 dia)", async ({ browser }) => {
  await fluxo(browser, "07-ausencia-registrar", "admin", "/producao-real/ausencias", undefined, async (p) => {
    await abrirRegistrar(p, "falta_dia_inteiro");
    await campo(p, "Observação").fill("falta e2e");
    await modal(p).getByRole("button", { name: "Registrar ausência" }).click();
    await p.waitForTimeout(2500);
    if (await modal(p).getByRole("button", { name: "Fechar" }).count()) await modal(p).getByRole("button", { name: "Fechar" }).first().click();
  });
});
test("08 registrar lote (02 a 04/12)", async ({ browser }) => {
  await fluxo(browser, "08-ausencia-lote", "operadorB", "/producao-real/ausencias", undefined, async (p) => {
    await abrirRegistrar(p, "atestado");
    await modal(p).getByText("Lançar vários dias de uma vez").click();
    const d = modal(p).getByPlaceholder("dd/mm/aaaa");
    await d.nth(0).fill("02/12/2026"); await d.nth(0).press("Escape");
    await d.nth(1).fill("04/12/2026"); await d.nth(1).press("Escape");
    await p.waitForTimeout(600);
    await modal(p).getByRole("button", { name: /^Registrar \d+ dias?$/ }).click();
    await p.waitForTimeout(3000);
    const resumo = await retrato(p);
    if (await modal(p).getByRole("button", { name: "Fechar" }).count()) await modal(p).getByRole("button", { name: "Fechar" }).first().click();
    return { resumo };
  });
});
test("09 atraso em aberto (hoje)", async ({ browser }) => {
  await fluxo(browser, "09-ausencia-atraso-aberto", "admin", "/producao-real/ausencias", undefined, async (p) => {
    await abrirRegistrar(p, "atraso");
    await modal(p).getByText("Funcionário ainda não chegou").click();
    await modal(p).getByRole("button", { name: "Registrar atraso em aberto" }).click();
    await p.waitForTimeout(3000);
    const r = await retrato(p);
    if (await modal(p).getByRole("button", { name: "Fechar" }).count()) await modal(p).getByRole("button", { name: "Fechar" }).first().click();
    return { r };
  });
});
test("10 editar ausência (novembro)", async ({ browser }) => {
  await fluxo(browser, "10-ausencia-editar", "admin", "/producao-real/ausencias", undefined, async (p) => {
    await filtrarDatas(p, "01/11/2026", "30/11/2026");
    await p.locator(".stx-apr-row").nth(2).click();
    await p.getByRole("button", { name: "Editar ausência" }).click();
    await campo(p, "Observação").fill("observação e2e editada");
    await campo(p, "Motivo da alteração").fill("correção e2e");
    await modal(p).getByRole("button", { name: /Salvar/ }).click();
    await p.waitForTimeout(2500);
  });
});
test("11 atraso registrado com chegada (atraso comum)", async ({ browser }) => {
  await fluxo(browser, "11-ausencia-atraso-chegada", "operadorB", "/producao-real/ausencias", undefined, async (p) => {
    await abrirRegistrar(p, "atraso", 4); // outro funcionário: o 2º da lista já recebeu a falta de 01/12 no fluxo 07
    await campo(p, "Chegada").fill("08:15");
    await modal(p).getByRole("button", { name: "Registrar ausência" }).click();
    await p.waitForTimeout(2500);
    if (await modal(p).getByRole("button", { name: "Fechar" }).count()) await modal(p).getByRole("button", { name: "Fechar" }).first().click();
  });
});

// ---------------- Relatórios ----------------
test("12 relatórios: baixar PDF e gerar nova versão (admin)", async ({ browser }) => {
  await fluxo(browser, "12-relatorios", "admin", "/relatorios", ".stx-rel-tabela", async (p) => {
    const downloads: { nome: string; inicio: string }[] = [];
    p.on("download", async (d) => { const s = await d.createReadStream(); const b: Buffer[] = []; for await (const c of s) b.push(c as Buffer); downloads.push({ nome: d.suggestedFilename(), inicio: Buffer.concat(b).subarray(0, 5).toString() }); });
    await p.locator(".stx-rel-tabela").getByRole("button", { name: "Baixar PDF" }).first().click();
    await p.waitForTimeout(4000);
    const gerar = p.locator(".stx-rel-tabela").getByRole("button", { name: "Gerar nova versão" });
    if (await gerar.count()) { await gerar.first().click(); await p.waitForTimeout(15000); }
    return { downloads: downloads.sort((a, b) => a.nome.localeCompare(b.nome)) };
  });
});
