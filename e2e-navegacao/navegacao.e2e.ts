// Navegação global (Precision UI — Fase 3): menu por perfil, troca de contexto, link direto, rotas do inventário
// pelo menu, tema, ocultar valores, Intelligence, menu do usuário e gaveta (tablet/smartphone).
import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { test, expect, PERFIS, MENU_ESPERADO, ROTAS_PROTEGIDAS, referenciaAntes, esperarShell, esperarPagina } from "./comum";

const RESULTADOS = path.join(__dirname, "resultados");
const gravar = (nome: string, dados: unknown) => { fs.mkdirSync(RESULTADOS, { recursive: true }); fs.writeFileSync(path.join(RESULTADOS, nome), JSON.stringify(dados, null, 2)); };

const CONTEXTO_DA_ROTA: Record<string, string> = {
  "/produtos": "Gestão e inteligência", "/maquinas": "Gestão e inteligência", "/custo-hora": "Gestão e inteligência",
  "/previsao": "Planejamento industrial", "/capacidade": "Planejamento industrial", "/escala-producao": "Planejamento industrial", "/relatorios": "Planejamento industrial",
  "/producao-real": "Operação", "/producao-real/apontamentos": "Operação", "/producao-real/ausencias": "Operação",
  "/producao-real/visao-geral": "Gestão e inteligência", "/producao-real/indicadores": "Gestão e inteligência", "/producao-real/funcionarios": "Gestão e inteligência",
  "/producao-real/desvios": "Gestão e inteligência", "/producao-real/paradas": "Gestão e inteligência", "/producao-real/validacao-previsao": "Gestão e inteligência",
};

const contextosNaBarra = (p: Page) => p.locator(".pxn-contexto .pxn-contexto-nome").allInnerTexts();
const contextoAtivo = (p: Page) => p.locator(".pxn-contexto[aria-current='true'] .pxn-contexto-nome").innerText();
const itensDoMenu = async (p: Page) => (await p.locator(".pxn-itens [data-nav-item] .pxn-item-rotulo").allTextContents()).map((s) => s.trim());
const itensAdmin = async (p: Page) => (await p.locator(".pxn-admin [data-nav-item] .pxn-item-rotulo").allTextContents()).map((s) => s.trim());

// ------------------------------------------------------------------ desktop
for (const perfil of PERFIS) {
  test(`menu e acesso direto por rota — ${perfil.id} @desktop`, async ({ abrirComo }) => {
    test.setTimeout(400_000);
    const p = await abrirComo(perfil.id, "/");
    const esperado = MENU_ESPERADO[perfil.id];
    const ctxEsperados = Object.keys(esperado).filter((c) => c !== "Administração");
    expect(await contextosNaBarra(p)).toEqual(ctxEsperados);
    expect(await itensAdmin(p)).toEqual(esperado["Administração"] ?? []);

    const antes = referenciaAntes(perfil.id);
    const depois: Record<string, string> = {};
    const contextoAoAbrir: Record<string, string | null> = {};
    for (const rota of ROTAS_PROTEGIDAS) {
      await p.goto(rota);
      await esperarShell(p);
      await esperarPagina(p);
      const negado = (await p.getByText("Você não tem permissão para acessar esta área.").count()) > 0;
      depois[rota] = negado ? "acesso restrito" : "permitido";
      const ativo = p.locator(".pxn-contexto[aria-current='true'] .pxn-contexto-nome");
      contextoAoAbrir[rota] = (await ativo.count()) ? await ativo.innerText() : null;
      if (!negado) {
        // link direto abre no contexto certo e com o item marcado
        expect(contextoAoAbrir[rota], rota).toBe(CONTEXTO_DA_ROTA[rota]);
        expect(await p.locator(".pxn-itens [aria-current='page']").count(), rota).toBe(1);
        // o menu do contexto aberto é exatamente o esperado para o perfil
        expect(await itensDoMenu(p), rota).toEqual(esperado[CONTEXTO_DA_ROTA[rota]]);
      }
    }
    gravar(`acesso-${perfil.id}.json`, { antes: antes.acesso, depois, contextoAoAbrir, menuAntigo: antes.menu, menuNovo: esperado });
    expect(depois, "mapa rota→permitido/negado IDÊNTICO ao de antes").toEqual(antes.acesso);
  });
}

test("troca de contexto pela barra superior (admin) @desktop", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/producao-real/visao-geral");
  expect(await contextoAtivo(p)).toBe("Gestão e inteligência");
  await expect(p.locator(".pxn-ctx-nome")).toHaveText("Gestão e inteligência");
  await p.locator(".pxn-contexto", { hasText: "Planejamento industrial" }).click();
  await expect(p).toHaveURL(/\/previsao$/);
  await esperarShell(p);
  expect(await contextoAtivo(p)).toBe("Planejamento industrial");
  expect(await itensDoMenu(p)).toEqual(MENU_ESPERADO.admin["Planejamento industrial"]);
  await p.locator(".pxn-contexto", { hasText: "Operação" }).click();
  await expect(p).toHaveURL(/\/producao-real$/);
  await esperarShell(p);
  expect(await contextoAtivo(p)).toBe("Operação");
  await p.locator(".pxn-contexto", { hasText: "Gestão e inteligência" }).click();
  await expect(p).toHaveURL(/\/producao-real\/visao-geral$/);
  // ?aba= do legado: link direto abre no contexto certo e marca a aba
  await p.goto("/?aba=faturamento");
  await esperarShell(p);
  expect(await contextoAtivo(p)).toBe("Gestão e inteligência");
  await expect(p.locator("[data-nav-item='faturamento']").first()).toHaveAttribute("aria-current", "page");
  await expect(p.locator(".pxn-trilha")).toContainText("Faturamento mensal");
});

test("todos os módulos do inventário são alcançáveis pelo menu (admin) @desktop", async ({ abrirComo }) => {
  test.setTimeout(900_000);
  const inicioPorContexto: Record<string, string> = { "Gestão e inteligência": "/produtos", "Planejamento industrial": "/capacidade", "Operação": "/producao-real/apontamentos" };
  const p = await abrirComo("admin", "/produtos");
  const visitados: { contexto: string; item: string; url: string }[] = [];
  for (const [ctx, itens] of Object.entries(MENU_ESPERADO.admin)) {
    for (const rotulo of itens) {
      const partida = inicioPorContexto[ctx] ?? "/produtos";
      await p.goto(partida);
      await esperarShell(p);
      const alvo = ctx === "Administração"
        ? p.locator(".pxn-admin [data-nav-item]", { hasText: rotulo })
        : p.locator(".pxn-itens [data-nav-item]").filter({ has: p.locator(".pxn-item-rotulo", { hasText: new RegExp(`^${rotulo.replace(/[()]/g, "\\$&")}$`) }) });
      await expect(alvo).toHaveCount(1);
      const id = await alvo.getAttribute("data-nav-item");
      const href = await alvo.getAttribute("href");
      await alvo.click();
      if (href) await expect(p).toHaveURL(new RegExp(`${href.replace(/\//g, "\\/")}$`));
      else await expect(p).toHaveURL(new RegExp(`\\?aba=${id}$`));
      if (id !== "escalaProducaoTv") {
        await esperarShell(p);
        await expect(p.locator(`[data-nav-item='${id}']`).first()).toHaveAttribute("aria-current", "page");
      }
      visitados.push({ contexto: ctx, item: rotulo, url: new URL(p.url()).pathname + new URL(p.url()).search });
    }
  }
  // dentro do monólito (/), item legado troca a aba sem recarregar (comportamento de sempre)
  await p.goto("/?aba=custos");
  await esperarShell(p);
  await p.locator(".pxn-itens [data-nav-item='bi']").click();
  await expect(p.locator(".pxn-itens [data-nav-item='bi']")).toHaveAttribute("aria-current", "page");
  gravar("rotas-pelo-menu-admin.json", visitados);
  expect(visitados).toHaveLength(Object.values(MENU_ESPERADO.admin).flat().length);
});

test("tema, ocultar valores, recolher menu (admin) @desktop", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/produtos");
  const temaInicial = await p.evaluate(() => document.documentElement.getAttribute("data-tema"));
  const outro = temaInicial === "dark" ? "light" : "dark";
  await p.getByRole("button", { name: temaInicial === "dark" ? "Tema claro" : "Tema escuro" }).click();
  await expect(p.locator("html")).toHaveAttribute("data-tema", outro);
  expect(await p.evaluate(() => localStorage.getItem("sittech-theme"))).toBe(outro);
  await expect(p.locator(".pxn-shell")).toHaveAttribute("data-theme", outro);
  await p.reload();
  await esperarShell(p);
  await expect(p.locator("html")).toHaveAttribute("data-tema", outro);
  await p.getByRole("button", { name: outro === "dark" ? "Tema claro" : "Tema escuro" }).click();
  await expect(p.locator("html")).toHaveAttribute("data-tema", temaInicial!);

  const meta = p.locator(".pxn-meta b");
  await expect(meta).toContainText(/R\$\s?[\d.]/);
  await p.getByRole("button", { name: "Ocultar valores" }).click();
  await expect(meta).toContainText("••••");
  await expect(p.getByRole("button", { name: "Mostrar valores" })).toHaveAttribute("aria-pressed", "true");
  await p.getByRole("button", { name: "Mostrar valores" }).click();
  await expect(meta).toContainText(/R\$\s?[\d.]/);

  const lateral = p.locator(".pxn-lateral");
  expect(Math.round((await lateral.boundingBox())!.width)).toBe(248);
  await p.getByRole("button", { name: "Recolher menu" }).click();
  await expect.poll(async () => Math.round((await lateral.boundingBox())!.width)).toBe(72);
  await expect(p.locator(".pxn-itens [data-nav-item='produtos']")).toHaveAccessibleName("Produtos");
  await p.getByRole("button", { name: "Expandir menu" }).click();
  await expect.poll(async () => Math.round((await lateral.boundingBox())!.width)).toBe(248);
});

test("Intelligence (Ctrl+K) e menu do usuário @desktop", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/produtos");
  await expect(p.locator(".pxn-topo .pxn-intel")).toBeVisible();
  await p.keyboard.press("Control+k");
  await expect(p.locator(".stx-intel-panel")).toBeVisible();
  await p.keyboard.press("Control+k");
  await expect(p.locator(".stx-intel-panel")).toHaveCount(0);

  const btn = p.locator(".pxn-usuario-btn");
  await btn.click();
  const menu = p.locator(".pxn-usuario-menu");
  await expect(menu.getByRole("button")).toHaveText(["Minha conta", "Usuários", "Importar dados", "Sair"]);
  await p.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
  await expect(btn).toBeFocused();
  await btn.click();
  await menu.getByRole("button", { name: "Minha conta" }).click();
  await expect(p.locator(".stx-modal-card")).toContainText("Trocar senha");
});

test("perfil sem histórico não vê a Intelligence; usuário comum não vê Administração @desktop", async ({ abrirComo }) => {
  const p = await abrirComo("usuario1", "/producao-real/apontamentos");
  await expect(p.locator(".pxn-intel")).toHaveCount(0);
  await p.locator(".pxn-usuario-btn").click();
  await expect(p.locator(".pxn-usuario-menu").getByRole("button")).toHaveText(["Minha conta", "Sair"]);
  await expect(p.locator(".pxn-admin")).toHaveCount(0);
  await expect(p.locator(".pxn-meta")).toHaveCount(0); // meta semanal só com financeiro (como antes)
});

// ------------------------------------------------------------------ gaveta (tablet / smartphone)
async function testarGaveta(p: Page) {
  const lateral = p.locator(".pxn-lateral");
  const menuBtn = p.getByRole("button", { name: "Abrir menu" });
  await expect(lateral).toBeHidden();
  await expect(menuBtn).toBeVisible();
  expect((await menuBtn.boundingBox())!.height).toBeGreaterThanOrEqual(44);
  await menuBtn.click();
  await expect(lateral).toBeVisible();
  await expect(lateral).toHaveAttribute("role", "dialog");
  await expect(lateral).toHaveAttribute("aria-modal", "true");
  // foco entra na gaveta e fica preso nela (Tab e Shift+Tab)
  expect(await p.evaluate(() => !!document.activeElement?.closest(".pxn-lateral"))).toBe(true);
  for (let i = 0; i < 40; i++) {
    await p.keyboard.press("Tab");
    expect(await p.evaluate(() => !!document.activeElement?.closest(".pxn-lateral")), `Tab ${i}`).toBe(true);
  }
  for (let i = 0; i < 5; i++) {
    await p.keyboard.press("Shift+Tab");
    expect(await p.evaluate(() => !!document.activeElement?.closest(".pxn-lateral"))).toBe(true);
  }
  // alvos de toque ≥ 44 px
  for (const box of await p.locator(".pxn-lateral .pxn-item, .pxn-lateral .pxn-cx-aba:visible, .pxn-lateral .pxn-meta").evaluateAll((els) => els.map((e) => e.getBoundingClientRect().height))) {
    expect(box).toBeGreaterThanOrEqual(44);
  }
  // Esc fecha e devolve o foco ao botão de menu
  await p.keyboard.press("Escape");
  await expect(lateral).toBeHidden();
  await expect(menuBtn).toBeFocused();
  // clique no fundo fecha
  await menuBtn.click();
  await expect(lateral).toBeVisible();
  await p.locator(".pxn-fundo").click({ position: { x: 360, y: 400 } });
  await expect(lateral).toBeHidden();
  // navegar por um item fecha a gaveta
  await menuBtn.click();
  await p.locator(".pxn-lateral [data-nav-item='prIndicadores']").click();
  await expect(p).toHaveURL(/\/producao-real\/indicadores$/);
  await esperarShell(p);
  await expect(lateral).toBeHidden();
}

test("gaveta no tablet: contextos curtos na barra, foco preso, Esc, fundo, alvos ≥44px @tablet", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/producao-real/visao-geral");
  await expect(p.locator(".pxn-contexto .pxn-contexto-curto")).toHaveText(["Gestão", "Planejamento", "Operação"]);
  await expect(p.locator(".pxn-contexto .pxn-contexto-nome").first()).toBeHidden();
  expect(await contextoAtivo(p).catch(() => null)).not.toBeNull();
  await testarGaveta(p);
});

test("gaveta no smartphone: abas de contexto na gaveta, foco preso, Esc, alvos ≥44px @smartphone", async ({ abrirComo }) => {
  const p = await abrirComo("admin", "/producao-real/visao-geral");
  await expect(p.locator(".pxn-contextos")).toBeHidden();
  await testarGaveta(p);
});

for (const perfil of PERFIS) {
  test(`menu completo pela gaveta (todas as abas de contexto) — ${perfil.id} @smartphone`, async ({ abrirComo }) => {
    const p = await abrirComo(perfil.id, "/");
    await p.getByRole("button", { name: "Abrir menu" }).click();
    const abas = p.locator(".pxn-gaveta-cx .pxn-cx-aba");
    const obtido: Record<string, string[]> = {};
    for (let i = 0; i < (await abas.count()); i++) {
      await abas.nth(i).click();
      await expect(abas.nth(i)).toHaveAttribute("aria-pressed", "true");
      obtido[await p.locator(".pxn-ctx-nome").innerText().then((t) => t.trim())] = await itensDoMenu(p);
    }
    const adm = await itensAdmin(p);
    if (adm.length) obtido["Administração"] = adm;
    // nomes do contexto vêm em maiúsculas pelo CSS; compara sem caixa
    const normal = Object.fromEntries(Object.entries(obtido).map(([k, v]) => [k.toLowerCase(), v]));
    const esperado = Object.fromEntries(Object.entries(MENU_ESPERADO[perfil.id]).map(([k, v]) => [k.toLowerCase(), v]));
    gravar(`menu-${perfil.id}.json`, obtido);
    expect(normal).toEqual(esperado);
  });
}

// ------------------------------------------------------------------ acessibilidade dos itens (refinamento 03/12)
/** Todos os controles do menu lateral (itens, Administração, Meta semanal, Recolher). */
const CONTROLES_LATERAL = ".pxn-lateral [data-nav-item], .pxn-lateral .pxn-meta, .pxn-lateral .pxn-recolher";

/** O controle está inteiro na janela e nada o cobre (o clique/toque cai nele mesmo). */
async function alcancavelNaTela(p: Page, sel: string, i: number) {
  return p.locator(sel).nth(i).evaluate((el) => {
    const r = el.getBoundingClientRect();
    if (r.height === 0 || r.top < 0 || r.bottom > window.innerHeight + 0.5 || r.left < 0 || r.right > window.innerWidth + 0.5) return false;
    const alvo = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !!alvo && (alvo === el || el.contains(alvo));
  });
}

test("1366×768: menu inteiro sem rolagem, por mouse e por teclado (Tab/Enter), nos 3 contextos @1366", async ({ abrirComo }) => {
  test.setTimeout(300_000);
  const p = await abrirComo("admin", "/produtos");
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
  for (const [ctx, partida] of [["Gestão e inteligência", "/produtos"], ["Planejamento industrial", "/previsao"], ["Operação", "/producao-real/apontamentos"]] as const) {
    await p.goto(partida);
    await esperarShell(p);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" });
    await expect(p.locator(".pxn-ctx-nome")).toHaveText(ctx);
    // nome do contexto inteiro (sem reticências) ao lado do botão de recolher
    expect(await p.locator(".pxn-ctx-nome").evaluate((e) => e.scrollWidth - e.clientWidth), ctx).toBeLessThanOrEqual(0);
    // sem rolagem: nenhuma lista com conteúdo escondido e todos os controles inteiros na tela, sem nada por cima
    expect(await p.locator(".pxn-itens").evaluate((e) => e.scrollHeight - e.clientHeight), ctx).toBeLessThanOrEqual(0);
    const n = await p.locator(CONTROLES_LATERAL).count();
    for (let i = 0; i < n; i++) expect(await alcancavelNaTela(p, CONTROLES_LATERAL, i), `${ctx} #${i}`).toBe(true);
    // teclado: Tab a partir do primeiro controle do menu passa por TODOS os itens, na ordem visual
    const esperado = await p.locator(".pxn-lateral [data-nav-item]").evaluateAll((els) => els.map((e) => e.getAttribute("data-nav-item")));
    await p.locator(".pxn-lateral-topo .pxn-recolher").focus();
    const visitados: string[] = [];
    for (let i = 0; i < esperado.length + 3; i++) {
      await p.keyboard.press("Tab");
      const id = await p.evaluate(() => (document.activeElement?.closest(".pxn-lateral") ? document.activeElement.getAttribute("data-nav-item") : "fora"));
      if (id === "fora") break;
      if (id) visitados.push(id);
    }
    expect(visitados, ctx).toEqual(esperado);
  }
  // Enter abre o item focado (link e item legado); clique de mouse no último item do contexto mais longo
  await p.goto("/produtos");
  await esperarShell(p);
  await p.locator(".pxn-itens [data-nav-item='maquinas']").focus();
  await p.keyboard.press("Enter");
  await expect(p).toHaveURL(/\/maquinas$/);
  await esperarShell(p);
  await p.locator(".pxn-itens [data-nav-item='custos']").focus();
  await p.keyboard.press("Enter");
  await expect(p).toHaveURL(/\?aba=custos$/);
  await esperarShell(p);
  await p.locator(".pxn-itens [data-nav-item='prDadosImportados']").click();
  await expect(p.locator(".pxn-itens [data-nav-item='prDadosImportados']")).toHaveAttribute("aria-current", "page");
  // Recolher pelo teclado (ícone na linha do contexto) e voltar
  await p.locator(".pxn-lateral-topo .pxn-recolher").focus();
  await p.keyboard.press("Enter");
  await expect(p.getByRole("button", { name: "Expandir menu" })).toBeVisible();
  await p.getByRole("button", { name: "Expandir menu" }).click();
  await expect(p.getByRole("button", { name: "Recolher menu" })).toBeVisible();
});

test("toque: todos os itens da gaveta alcançáveis por rolagem e acionáveis por toque @tablet @smartphone", async ({ abrirComo }) => {
  test.setTimeout(300_000);
  const p = await abrirComo("admin", "/produtos");
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
  await p.getByRole("button", { name: "Abrir menu" }).tap();
  const abas = p.locator(".pxn-gaveta-cx .pxn-cx-aba:visible");
  const nAbas = Math.max(1, await abas.count()); // tablet: contexto vem da barra superior (sem abas na gaveta)
  for (let a = 0; a < nAbas; a++) {
    if (await abas.count()) await abas.nth(a).tap();
    const n = await p.locator(CONTROLES_LATERAL).count();
    for (let i = 0; i < n; i++) {
      const el = p.locator(CONTROLES_LATERAL).nth(i);
      if (!(await el.isVisible())) continue; // "Recolher menu" não existe na gaveta
      await el.scrollIntoViewIfNeeded();
      expect(await alcancavelNaTela(p, CONTROLES_LATERAL, i), `aba ${a} #${i}`).toBe(true);
      expect((await el.boundingBox())!.height, `alvo de toque aba ${a} #${i}`).toBeGreaterThanOrEqual(44);
    }
  }
  // o último item da lista (depois de rolar) abre por toque e fecha a gaveta
  if (await abas.count()) await abas.first().tap();
  const ultimo = p.locator(".pxn-itens [data-nav-item]").last();
  await ultimo.scrollIntoViewIfNeeded();
  await ultimo.tap();
  await expect(p).toHaveURL(/\?aba=prDadosImportados$/);
  await esperarShell(p);
  await expect(p.locator(".pxn-lateral")).toBeHidden();
});
