// Frente D — fluxos que GRAVAM. Banco recriado no início; cada fluxo registra: chamadas de escrita do navegador
// (REST/RPC/API com corpo e status), a diferença normalizada do banco inteiro (todas as tabelas de public) antes × depois
// do fluxo, e o retrato da tela ao final. Saída: retratos/<rotulo>/gravacoes/NN-nome.json (comparados ANTES × DEPOIS).
import type { Page } from "@playwright/test";
import {
  test, expect, novaPagina, abrir, retrato, gravarRetrato, recriarBanco, despejarBanco, diferencaBanco,
  gravarChamadas, normalizarChamadas, uuidsDe, senhaDeTeste, type PerfilId,
} from "./comum";

test.describe.configure({ mode: "serial" });
let conhecidos = new Set<string>();
test.beforeAll(async () => { await recriarBanco(); conhecidos = uuidsDe(despejarBanco()); });

async function fluxo(browser: import("@playwright/test").Browser, nome: string, perfil: PerfilId, rota: string, pronto: string | undefined, acao: (p: Page) => Promise<void>) {
  const { ctx, page } = await novaPagina(browser, perfil);
  await abrir(page, rota, pronto);
  const antes = despejarBanco();
  const chamadas = gravarChamadas(page);
  await acao(page);
  await page.waitForTimeout(2500);
  const depois = despejarBanco();
  const tela = await retrato(page);
  gravarRetrato(`gravacoes/${nome}`, { chamadas: normalizarChamadas(chamadas, conhecidos), banco: diferencaBanco(antes, depois, conhecidos), tela });
  await ctx.close();
}
const linha = (p: Page, sel: string, texto: string) => p.locator(sel).filter({ hasText: texto }).first();
const titulo = (escopo: ReturnType<Page["locator"]>, t: string) => escopo.locator(`button[title="${t}"]`).first();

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
test("05 máquina excluir (sem uso)", async ({ browser }) => {
  await fluxo(browser, "05-maquina-excluir", "admin", "/maquinas", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "Fresadora E2E 2"), "Excluir").click();
    await expect(linha(p, ".stx-entry", "Fresadora E2E 2")).toHaveCount(0);
  });
});
test("06 máquina excluir (em uso: recusado)", async ({ browser }) => {
  await fluxo(browser, "06-maquina-excluir-em-uso", "admin", "/maquinas", ".stx-entry", async (p) => {
    await titulo(p.locator(".stx-entry").first(), "Excluir").click();
  });
});

// ---------------- Funcionários ----------------
test("07 funcionário criar", async ({ browser }) => {
  await fluxo(browser, "07-funcionario-criar", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await p.getByRole("button", { name: "+ Novo funcionário" }).click();
    await p.getByPlaceholder("Ex: João").fill("João E2E");
    await p.locator(".stx-form input[inputmode=decimal]").first().fill("2500,50");
    await p.locator(".stx-form select").first().selectOption({ index: 2 });
    await p.getByRole("button", { name: "+ Adicionar item de custo" }).click();
    await p.getByPlaceholder("Ex: INSS, VT, 13º...").last().fill("INSS");
    await p.locator(".stx-custo-item-row input[inputmode=decimal]").last().fill("300");
    await p.getByRole("button", { name: "+ Adicionar item de custo" }).click(); // linha vazia: descartada (D14)
    await p.getByRole("button", { name: "Salvar funcionário" }).click();
    await expect(linha(p, ".stx-func-card", "João E2E")).toBeVisible();
  });
});
test("08 funcionário editar", async ({ browser }) => {
  await fluxo(browser, "08-funcionario-editar", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await titulo(linha(p, ".stx-func-card", "João E2E"), "Editar").click();
    await p.locator(".stx-form input[inputmode=decimal]").first().fill("2600");
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(linha(p, ".stx-func-card", "2.600,00")).toBeVisible();
  });
});
test("09 funcionário duplicar", async ({ browser }) => {
  await fluxo(browser, "09-funcionario-duplicar", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await titulo(linha(p, ".stx-func-card", "João E2E"), "Duplicar").click();
    await expect(linha(p, ".stx-func-card", "João E2E (cópia)")).toBeVisible();
  });
});
test("10 funcionário unificar: cópia → original (simular, decidir custos, confirmar)", async ({ browser }) => {
  await fluxo(browser, "10-funcionario-unificar", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await titulo(linha(p, ".stx-func-card", "João E2E (cópia)"), "Unificar cadastro duplicado (somente administrador)").click();
    const m = p.locator(".stx-modal-card");
    await expect(m.locator("#ex-destino")).toBeVisible({ timeout: 30_000 });
    const valor = await m.locator("#ex-destino option").evaluateAll((os) => (os as HTMLOptionElement[]).find((o) => /João E2E(?! (cópia))/.test(o.text) && !o.text.includes("(cópia)"))?.value ?? "");
    await m.locator("#ex-destino").selectOption(valor);
    await m.getByRole("button", { name: "Simular (nada será alterado)" }).click();
    await expect(m.getByRole("button", { name: "Unificar e remover cadastro duplicado" })).toBeVisible({ timeout: 30_000 });
    const nomes = await m.locator('input[type="radio"]').evaluateAll((rs) => [...new Set((rs as HTMLInputElement[]).map((r) => r.name))]);
    for (const n of nomes) { await m.locator(`input[type="radio"][name="${n}"]`).first().check(); await p.waitForTimeout(1500); }
    gravarRetrato("gravacoes/10-funcionario-unificar-plano", await retrato(p));
    await m.getByRole("button", { name: "Unificar e remover cadastro duplicado" }).click();
    await p.waitForTimeout(3000);
  });
});
test("11 funcionário unificar: só simular", async ({ browser }) => {
  await fluxo(browser, "11-funcionario-simular", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await titulo(linha(p, ".stx-func-card", "João E2E"), "Unificar cadastro duplicado (somente administrador)").click();
    const m = p.locator(".stx-modal-card");
    await expect(m.locator("#ex-destino")).toBeVisible({ timeout: 30_000 });
    await m.locator("#ex-destino").selectOption({ index: 1 });
    await m.getByRole("button", { name: "Simular (nada será alterado)" }).click();
    await p.waitForTimeout(3000);
  });
});
test("12 funcionário desativar e reativar", async ({ browser }) => {
  await fluxo(browser, "12-funcionario-desativar-reativar", "admin", "/?aba=funcionarios", ".stx-func-card", async (p) => {
    await linha(p, ".stx-func-card", "Funcionário 07").getByRole("button", { name: "DESATIVAR FUNCIONÁRIO" }).click();
    const m = p.locator(".stx-modal-card");
    await p.waitForTimeout(1500);
    await m.locator("#sit-motivo").fill("teste e2e");
    await m.getByRole("button", { name: "DESATIVAR FUNCIONÁRIO" }).click();
    await expect(m.getByText("Concluído")).toBeVisible();
    await m.getByRole("button", { name: "Fechar" }).click();
    await p.getByRole("button", { name: /^Inativos \(/ }).click();
    await linha(p, ".stx-func-card", "Funcionário 07").getByRole("button", { name: "REATIVAR FUNCIONÁRIO" }).click();
    await p.waitForTimeout(1500);
    await m.getByRole("button", { name: "REATIVAR FUNCIONÁRIO" }).click();
    await expect(m.getByText("Concluído")).toBeVisible();
    await m.getByRole("button", { name: "Fechar" }).click();
  });
});

// ---------------- Usuários ----------------
test("13 usuário editar nome e permissões", async ({ browser }) => {
  await fluxo(browser, "13-usuario-editar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(800);
    await p.getByPlaceholder("Nome completo").fill("Capacidade E2E editado");
    await p.locator(".stx-permissoes-item").filter({ hasText: /^Previsão/ }).first().locator("input").check();
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await expect(linha(p, ".stx-entry", "Capacidade E2E editado")).toBeVisible();
  });
});
test("14 usuário desativar e ativar", async ({ browser }) => {
  await fluxo(browser, "14-usuario-desativar-ativar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Desativar").click();
    await expect(titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Ativar")).toBeVisible();
    await p.waitForTimeout(1000);
    await titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Ativar").click();
    await expect(titulo(linha(p, ".stx-entry", "capacidade-integ@e2e.invalid"), "Desativar")).toBeVisible();
  });
});
test("15 usuário criar (API de admin não emulada: mesma recusa)", async ({ browser }) => {
  await fluxo(browser, "15-usuario-criar", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await p.getByRole("button", { name: "+ Novo usuário" }).click();
    await p.getByRole("button", { name: "Criar usuário" }).click(); // vazio: "Preenche nome e e-mail."
    await p.getByPlaceholder("Nome completo").fill("Novo E2E");
    await p.getByPlaceholder("usuario@empresa.com").fill("admin2@e2e.invalid");
    await p.getByRole("button", { name: "Criar usuário" }).click(); // duplicado
    await p.getByPlaceholder("usuario@empresa.com").fill("novo@e2e.invalid");
    await p.getByPlaceholder("mínimo 6 caracteres").fill("123");
    await p.getByRole("button", { name: "Criar usuário" }).click(); // senha curta
    await p.getByPlaceholder("mínimo 6 caracteres").fill("123456");
    await p.getByRole("button", { name: "Supervisão de Produção" }).click();
    await p.getByRole("button", { name: "Criar usuário" }).click(); // API
  });
});
test("16 usuário redefinir senha (API de admin não emulada)", async ({ browser }) => {
  await fluxo(browser, "16-usuario-reset-senha", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    await titulo(linha(p, ".stx-entry", "semperm@e2e.invalid"), "Redefinir senha").click();
    await p.getByPlaceholder("Nova senha (mínimo 6 caracteres)").fill("12");
    await p.locator(".stx-reset-senha-box").getByRole("button", { name: "Confirmar" }).click();
    await p.getByPlaceholder("Nova senha (mínimo 6 caracteres)").fill("abcdef");
    await p.locator(".stx-reset-senha-box").getByRole("button", { name: "Confirmar" }).click();
  });
});
test("17 último administrador (rebaixar e desativar recusados)", async ({ browser }) => {
  await fluxo(browser, "17-ultimo-admin", "admin", "/?aba=usuarios", ".stx-entry", async (p) => {
    for (const e of ["admin2@e2e.invalid", "admin3@e2e.invalid"]) {
      await titulo(linha(p, ".stx-entry", e), "Desativar").click();
      await expect(titulo(linha(p, ".stx-entry", e), "Ativar")).toBeVisible();
    }
    await titulo(linha(p, ".stx-entry", "admin1@e2e.invalid"), "Editar").click();
    await p.waitForTimeout(800);
    await p.locator(".stx-form-grid select").first().selectOption("usuario");
    await p.getByRole("button", { name: "Salvar alterações" }).click();
    await p.waitForTimeout(800);
    const r1 = await retrato(p);
    await p.getByRole("button", { name: "Cancelar" }).click();
    await titulo(linha(p, ".stx-entry", "admin1@e2e.invalid"), "Desativar").click();
    await p.waitForTimeout(800);
    gravarRetrato("gravacoes/17-ultimo-admin-rebaixar-tela", r1);
    for (const e of ["admin2@e2e.invalid", "admin3@e2e.invalid"]) {
      await titulo(linha(p, ".stx-entry", e), "Ativar").click();
      await expect(titulo(linha(p, ".stx-entry", e), "Desativar")).toBeVisible();
    }
  });
});

// ---------------- Importar ----------------
test("18 importar funcionários, meses e faturamento", async ({ browser }) => {
  await fluxo(browser, "18-importar", "admin", "/?aba=importar", undefined, async (p) => {
    await p.getByPlaceholder("Cole aqui, uma linha por funcionário...").fill("Maria Import E2E;Operação Import E2E;2100,10;INSS:200;VT:150,5\nlinha inválida");
    await p.getByRole("button", { name: "Importar funcionários" }).click();
    await expect(p.locator(".stx-import-resultado").first()).toBeVisible();
    await p.getByPlaceholder("Cole aqui, uma linha por mês...").fill("2025-03;9;30000;12000");
    await p.getByRole("button", { name: "Importar meses" }).click();
    await p.waitForTimeout(1500);
    await p.getByPlaceholder("Cole aqui, uma linha por lançamento...").fill("2025-03-10;4321,5;NF E2E");
    await p.getByRole("button", { name: "Importar lançamentos" }).click();
    await expect(p.locator(".stx-import-resultado")).toHaveCount(3);
  });
});
test("19 importar: nenhuma linha válida", async ({ browser }) => {
  await fluxo(browser, "19-importar-invalido", "admin", "/?aba=importar", undefined, async (p) => {
    await p.getByPlaceholder("Cole aqui, uma linha por funcionário...").fill("só texto");
    await p.getByRole("button", { name: "Importar funcionários" }).click();
    await expect(p.locator(".stx-import-resultado").first()).toBeVisible();
  });
});

// ---------------- Minha conta ----------------
test("20 minha conta: validações e troca de senha (e volta)", async ({ browser }) => {
  await fluxo(browser, "20-minha-conta", "sem_permissao", "/?aba=prDadosImportados", undefined, async (p) => {
    const abrirModal = async () => { await p.locator(".pxn-usuario-btn").click(); await p.getByRole("button", { name: "Minha conta" }).click(); };
    await abrirModal();
    const m = p.locator(".stx-modal-card");
    const s = m.locator('input[type="password"]');
    const tentar = async (a: string, n: string, c: string) => { await s.nth(0).fill(a); await s.nth(1).fill(n); await s.nth(2).fill(c); await m.getByRole("button", { name: "Salvar nova senha" }).click(); await p.waitForTimeout(1200); return (await m.textContent()) ?? ""; };
    const msgs: string[] = [];
    const extrair = (t: string) => (t.match(/(Senha atual incorreta\.|A nova senha precisa[^.]*\.|As senhas novas não coincidem\.|Não foi possível trocar[^.]*\.[^.]*\.|Senha alterada com sucesso\.)/) ?? [""])[0];
    msgs.push(extrair(await tentar(senhaDeTeste(), "abc", "abc")));
    msgs.push(extrair(await tentar(senhaDeTeste(), "nova-e2e-1", "nova-e2e-2")));
    msgs.push(extrair(await tentar(senhaDeTeste(), "nova-e2e-1", "nova-e2e-1")));
    msgs.push(extrair(await tentar("nova-e2e-1", senhaDeTeste(), senhaDeTeste()))); // volta à senha de teste
    gravarRetrato("gravacoes/20-minha-conta-mensagens", msgs);
    expect(msgs[3]).toBe("Senha alterada com sucesso.");
  });
});
