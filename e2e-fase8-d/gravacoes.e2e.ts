// Fase 8 / Frente D — fluxos que GRAVAM (Máquinas, Usuários, Relatórios). Banco recriado no início; cada fluxo registra:
// chamadas de escrita do navegador (REST/RPC/API com corpo e status = PAYLOAD), a diferença normalizada do banco inteiro
// (todas as tabelas de public) antes × depois do fluxo, e o retrato da tela ao final.
// Saída: retratos/<rotulo>/gravacoes/NN-nome.json (comparados ANTES × DEPOIS pelo comparar.e2e.ts).
import type { Page } from "@playwright/test";
import {
  test, expect, novaPagina, abrir, retrato, gravarRetrato, recriarBanco, despejarBanco, diferencaBanco,
  gravarChamadas, normalizarChamadas, uuidsDe, type PerfilId,
} from "./comum";

test.describe.configure({ mode: "serial" });
let conhecidos = new Set<string>();
test.beforeAll(async () => { await recriarBanco(); conhecidos = uuidsDe(despejarBanco()); });

async function fluxo(browser: import("@playwright/test").Browser, nome: string, perfil: PerfilId, rota: string, pronto: string | undefined, acao: (p: Page) => Promise<unknown>) {
  const { ctx, page } = await novaPagina(browser, perfil);
  await abrir(page, rota, pronto);
  const antes = despejarBanco();
  const chamadas = gravarChamadas(page);
  const extra = await acao(page);
  await page.waitForTimeout(2500);
  const depois = despejarBanco();
  const tela = await retrato(page);
  gravarRetrato(`gravacoes/${nome}`, { chamadas: normalizarChamadas(chamadas, conhecidos), banco: diferencaBanco(antes, depois, conhecidos), tela, ...(extra ? { extra } : {}) });
  await ctx.close();
}
/** Fase 9 (G1): Excluir pede confirmação. Sem diálogo (ANTES) não faz nada; com diálogo (DEPOIS) confirma. Mesmo roteiro nas duas rodadas. */
async function confirmarSeHouver(p: Page) {
  const botao = p.locator("[data-f9-confirmar]");
  try { await botao.waitFor({ state: "visible", timeout: 2500 }); } catch { return; }
  await botao.click();
}
const linha = (p: Page, sel: string, texto: string) => p.locator(sel).filter({ hasText: texto }).first();
const titulo = (escopo: ReturnType<Page["locator"]>, t: string) => escopo.locator(`button[title="${t}"]`).first();
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** Caixa de uma permissão pelo rótulo EXATO (texto do <label>, igual antes e depois). */
const permissao = (p: Page, rotulo: string) => p.locator(".stx-permissoes-item").filter({ hasText: new RegExp(`^\\s*${esc(rotulo)}\\s*$`) }).locator("input");
async function clicarPermissoes(p: Page, rotulos: string[]) { for (const r of rotulos) { await permissao(p, r).click(); await p.waitForTimeout(80); } }

// ---------------- Máquinas ----------------
test("01 máquina criar", async ({ browser }) => {
  await fluxo(browser, "01-maquina-criar", "admin", "/maquinas", ".stx-entry", async (p) => {
    await p.getByRole("button", { name: "+ Nova máquina" }).click();
    await p.getByPlaceholder("Ex: Rosqueadeira 3").fill("Fresadora E2E");
    await p.locator(".stx-form select").first().selectOption({ index: 1 });
    await p.getByRole("button", { name: "Adicionar máquina" }).click();
    await expect(linha(p, ".stx-entry", "Fresadora E2E")).toBeVisible();
  });
});
test("02 máquina criar com nova operação", async ({ browser }) => {
  await fluxo(browser, "02-maquina-nova-operacao", "admin", "/maquinas", ".stx-entry", async (p) => {
    await p.getByRole("button", { name: "+ Nova máquina" }).click();
    await p.getByPlaceholder("Ex: Rosqueadeira 3").fill("Torno E2E");
    await p.locator(".stx-form select").first().selectOption("__nova__");
    await p.getByPlaceholder("Nome da operação").fill("Operação E2E");
    await p.locator('button[title="Adicionar operação"]').click();
    await p.waitForTimeout(1200);
    await p.getByRole("button", { name: "Adicionar máquina" }).click();
    await expect(linha(p, ".stx-entry", "Torno E2E")).toBeVisible();
  });
});
test("03 máquina editar", async ({ browser }) => {
  await fluxo(browser, "03-maquina-editar", "admin", "/maquinas", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "Fresadora E2E"), "Editar").click();
    await p.getByPlaceholder("Ex: Rosqueadeira 3").fill("Fresadora E2E 2");
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(linha(p, ".stx-entry", "Fresadora E2E 2")).toBeVisible();
  });
});
test("04 máquina pausar e retomar", async ({ browser }) => {
  await fluxo(browser, "04-maquina-pausar-retomar", "admin", "/maquinas", ".stx-entry", async (p) => {
    await linha(p, ".stx-entry", "Fresadora E2E 2").getByRole("button", { name: "⏸ Pausar" }).click();
    await expect(linha(p, ".stx-entry", "Fresadora E2E 2").getByRole("button", { name: "▶ Retomar" })).toBeVisible();
    await p.waitForTimeout(1200);
    await linha(p, ".stx-entry", "Fresadora E2E 2").getByRole("button", { name: "▶ Retomar" }).click();
    await expect(linha(p, ".stx-entry", "Fresadora E2E 2").getByRole("button", { name: "⏸ Pausar" })).toBeVisible();
  });
});
test("05 máquina pausar (fica pausada) e editar a pausada", async ({ browser }) => {
  await fluxo(browser, "05-maquina-pausada-editar", "admin", "/maquinas", ".stx-entry", async (p) => {
    await linha(p, ".stx-entry", "Torno E2E").getByRole("button", { name: "⏸ Pausar" }).click();
    await expect(linha(p, ".stx-entry", "Torno E2E").getByRole("button", { name: "▶ Retomar" })).toBeVisible();
    await p.waitForTimeout(1000);
    await titulo(linha(p, ".stx-entry", "Torno E2E"), "Editar").click();
    await p.getByPlaceholder("Ex: Rosqueadeira 3").fill("Torno E2E pausado");
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(linha(p, ".stx-entry", "Torno E2E pausado")).toBeVisible();
  });
});
test("06 máquina excluir (sem uso)", async ({ browser }) => {
  await fluxo(browser, "06-maquina-excluir", "admin", "/maquinas", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "Fresadora E2E 2"), "Excluir").click();
    await confirmarSeHouver(p);
    await expect(linha(p, ".stx-entry", "Fresadora E2E 2")).toHaveCount(0);
  });
});
test("07 máquina excluir (em uso: recusado)", async ({ browser }) => {
  await fluxo(browser, "07-maquina-excluir-em-uso", "admin", "/maquinas", ".stx-entry", async (p) => {
    await titulo(p.locator(".stx-entry").first(), "Excluir").click();
    await confirmarSeHouver(p);
  });
});

// ---------------- Usuários ----------------
test("08 usuário editar nome e permissões", async ({ browser }) => {
  await fluxo(browser, "08-usuario-editar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(800);
    await p.getByPlaceholder("Nome completo").fill("Capacidade E2E editado");
    await clicarPermissoes(p, ["Previsão"]);
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(linha(p, ".stx-entry", "Capacidade E2E editado")).toBeVisible();
  });
});
// Mesma sequência de cliques em todos os grupos (marca e desmarca, inclusive permissões que já estavam marcadas).
const CLIQUES_A = [
  "Escala de Produção — Fechar período SEM contagem (emergência, com motivo e auditoria)",
  "Capacidade", "Produção Real — Histórico", "Escala de Produção — TV (somente leitura)", "Produtos", "Máquinas",
  "Custo por Hora", "Auditoria", "Produção Real — Apontamento", "Capacidade", "Financeiro", "Escala de Produção — Relatórios semanais em PDF (gerar, consultar, baixar)",
  "Produção Real — Ocorrências",
];
test("09 usuário: permissões em todos os grupos (operador A)", async ({ browser }) => {
  await fluxo(browser, "09-usuario-permissoes-grupos", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "usuario2@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(900);
    await clicarPermissoes(p, CLIQUES_A);
    const marcadas = await p.locator(".stx-permissoes-item").evaluateAll((ls) => ls.filter((l) => (l.querySelector("input") as HTMLInputElement).checked).map((l) => (l.textContent ?? "").replace(/\s+/g, " ").trim()));
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(1500);
    return { marcadasAntesDeSalvar: marcadas };
  });
});
test("10 usuário: preset Supervisão + ajustes individuais (sem permissão)", async ({ browser }) => {
  await fluxo(browser, "10-usuario-preset-ajustes", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "semperm@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(900);
    await clicarPermissoes(p, ["Máquinas", "Previsão"]);
    await p.getByRole("button", { name: "Supervisão de Produção" }).click();
    const aposPreset = await p.locator(".stx-permissoes-item input:checked").count();
    await clicarPermissoes(p, ["Faltas e Ausências", "Escala de Produção — Fechar período (apontamentos + estoque físico + nova programação)", "Usuários"]);
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(1500);
    return { marcadasAposPreset: aposPreset };
  });
});
test("11 usuário: desmarcar tudo e salvar (operador B)", async ({ browser }) => {
  await fluxo(browser, "11-usuario-desmarcar-tudo", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "usuario1@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(900);
    const n = await p.locator(".stx-permissoes-item input").count();
    for (let i = 0; i < n; i++) { const c = p.locator(".stx-permissoes-item input").nth(i); if (await c.isChecked()) await c.click(); }
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(1500);
  });
});
test("12 usuário: rebaixar admin para usuário com permissões (admin3)", async ({ browser }) => {
  await fluxo(browser, "12-usuario-rebaixar-com-permissoes", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "admin3@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(900);
    await p.locator(".stx-form-grid select").first().selectOption("usuario");
    await clicarPermissoes(p, ["Produtos", "Escala de Produção", "Usuários"]);
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(1500);
  });
});
test("13 usuário desativar e ativar", async ({ browser }) => {
  await fluxo(browser, "13-usuario-desativar-ativar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Desativar").click();
    await expect(titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Ativar")).toBeVisible();
    await p.waitForTimeout(1000);
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Ativar").click();
    await expect(titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Desativar")).toBeVisible();
  });
});
test("14 usuário criar (API de admin não emulada: corpo enviado comparado)", async ({ browser }) => {
  await fluxo(browser, "14-usuario-criar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await p.getByRole("button", { name: "+ Novo usuário" }).click();
    await p.getByRole("button", { name: "Criar usuário" }).click(); // vazio
    await p.getByPlaceholder("Nome completo").fill("Novo E2E");
    await p.getByPlaceholder("usuario@empresa.com").fill("admin2@e2e.invalid");
    await p.getByRole("button", { name: "Criar usuário" }).click(); // duplicado
    await p.getByPlaceholder("usuario@empresa.com").fill("novo@e2e.invalid");
    await p.getByPlaceholder("mínimo 6 caracteres").fill("123");
    await p.getByRole("button", { name: "Criar usuário" }).click(); // senha curta
    await p.getByPlaceholder("mínimo 6 caracteres").fill("123456");
    await p.getByRole("button", { name: "Supervisão de Produção" }).click();
    await clicarPermissoes(p, ["Previsão", "Escala de Produção — Confirmar/ajustar estoque intermediário (WIP)", "Funcionários", "Custo por Hora", "Faltas e Ausências"]);
    await p.getByRole("button", { name: "Criar usuário" }).click(); // API
  });
});
test("15 usuário redefinir senha (API de admin não emulada)", async ({ browser }) => {
  await fluxo(browser, "15-usuario-reset-senha", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "semperm@e2e.invalid"), "Redefinir senha").click();
    await p.getByPlaceholder("Nova senha (mínimo 6 caracteres)").fill("12");
    await p.locator(".stx-reset-senha-box").getByRole("button", { name: "Confirmar" }).click();
    await p.getByPlaceholder("Nova senha (mínimo 6 caracteres)").fill("abcdef");
    await p.locator(".stx-reset-senha-box").getByRole("button", { name: "Confirmar" }).click();
  });
});
test("16 último administrador (rebaixar e desativar recusados)", async ({ browser }) => {
  await fluxo(browser, "16-ultimo-admin", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    // admin3 já foi rebaixado no fluxo 12; sobra admin2 além do admin1
    await titulo(linha(p, ".stx-entry", "admin2@e2e.invalid"), "Desativar").click();
    await expect(titulo(linha(p, ".stx-entry", "admin2@e2e.invalid"), "Ativar")).toBeVisible();
    await titulo(linha(p, ".stx-entry", "admin1@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(800);
    await p.locator(".stx-form-grid select").first().selectOption("usuario");
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(800);
    const r1 = await retrato(p);
    await p.getByRole("button", { name: "Cancelar" }).click();
    await titulo(linha(p, ".stx-entry", "admin1@e2e.invalid"), "Desativar").click();
    await p.waitForTimeout(800);
    gravarRetrato("gravacoes/16-ultimo-admin-rebaixar-tela", r1);
    await titulo(linha(p, ".stx-entry", "admin2@e2e.invalid"), "Ativar").click();
    await expect(titulo(linha(p, ".stx-entry", "admin2@e2e.invalid"), "Desativar")).toBeVisible();
  });
});

// ---------------- Relatórios ----------------
test("17 relatórios: baixar PDF (linha e versão) e gerar nova versão (admin)", async ({ browser }) => {
  await fluxo(browser, "17-relatorios", "admin", "/relatorios", ".stx-rel-tabela", async (p) => {
    const downloads: { nome: string; inicio: string }[] = [];
    p.on("download", async (d) => { const s = await d.createReadStream(); const b: Buffer[] = []; for await (const c of s) b.push(c as Buffer); downloads.push({ nome: d.suggestedFilename(), inicio: Buffer.concat(b).subarray(0, 5).toString() }); });
    await p.locator(".stx-rel-tabela").getByRole("button", { name: "Baixar PDF" }).first().click();
    await p.waitForTimeout(4000);
    const versoes = p.locator(".stx-rel-tabela").getByRole("button", { name: /^Versões \(/ });
    if (await versoes.count()) {
      await versoes.first().click(); await p.waitForTimeout(2000);
      await p.locator(".stx-rel-tabela .stx-rel-versao").last().getByRole("button", { name: "Baixar PDF" }).click(); await p.waitForTimeout(4000);
    }
    const verificar = await p.locator(".stx-rel-tabela a", { hasText: "Verificar" }).evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href")!.replace(/[0-9a-f-]{36}/, "<id>")));
    const gerar = p.locator(".stx-rel-tabela").getByRole("button", { name: "Gerar nova versão" });
    if (await gerar.count()) { await gerar.first().click(); await p.waitForTimeout(15000); }
    return { downloads: downloads.sort((a, b) => a.nome.localeCompare(b.nome)), verificar };
  });
});
