/* eslint-disable @typescript-eslint/no-explicit-any -- referência JSON livre */
// Fase 8, Frente E (visualização financeira): verificações COMPLEMENTARES à suíte de conteúdo da Fase 7.
// E2E_MODO=antes grava referencia/f8e-*.json sobre o código-base (release/precision-ui-rc1 5e6656e, sem nenhuma mudança da
// Frente E); E2E_MODO=depois compara (nunca regrava). Mesmo relógio (01/12/2026 10:30 SP), mesmos dados (banco recriado).
//  1. PAYLOADS: corpo de cada resposta REST (sha256) por perfil e tela — mesmos dados chegando ao navegador.
//  2. LARGURAS × TEMAS: conteúdo extraído (mesmos extratores da Fase 7) em 1920/1366/768/390, claro e escuro.
//  3. TECLADO: sequência de foco (nomes acessíveis) por Tab nas 3 telas.
//  4. CONSOLE: erros de console por tela (depois ⊆ antes).
//  5. V15: sem Financeiro, nenhum valor em R$ na tela e nenhuma linha das tabelas financeiras na rede.
//  6. CAPTURAS antes/depois em C:\dev\Sittech-Fase8\E-financeiro\.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { test, expect } from "@playwright/test";
import { abrir, conferirRef, paginaDe, refJson, MODO, GATEWAY, type PerfilId } from "./comum";
import { extrairBI, extrairCustos, extrairFaturamento, extrairInicio } from "./extrair";

const PASTA_CAP = process.env.E2E_PASTA_CAP || "C:/dev/Sittech-Fase8/E-financeiro";
const TELAS = [
  { id: "inicio", url: "/", extrair: extrairInicio },
  { id: "faturamento", url: "/?aba=faturamento", extrair: extrairFaturamento },
  { id: "bi", url: "/?aba=bi", extrair: extrairBI },
  { id: "custos", url: "/?aba=custos", extrair: extrairCustos },
] as const;
const PERFIS_REDE: PerfilId[] = ["admin", "financeiro", "semfin", "custohora", "semperm"];
const SEM_FIN: PerfilId[] = ["semfin", "custohora", "semperm"];
const TABELAS_FIN = ["fixed_costs", "variable_entries", "faturamentos", "receitas", "funcionarios", "funcionario_custos"];

/** Diferenças APROVADAS da Frente E aplicadas à referência (documentadas em docs/precision-ui/fase8/frente-e-financeiro.md). */
function aprovadas(tela: string, valor: any) {
  return (ref: any) => {
    let r = ref;
    // EIXO (Fase 7): quais rótulos de MÊS do eixo X cabem depende da largura do gráfico; eixo Y exato; meses reais em ordem; último igual.
    const eixo = (g: any, novo: any) => {
      if (!g || !novo) return g;
      const ehMes = (m: string) => /^[A-Z][a-zç]{2}\/\d{2}$/.test(m);
      expect(novo.meses.filter((m: string) => !ehMes(m)), `eixo Y ${g.titulo}`).toEqual(g.meses.filter((m: string) => !ehMes(m)));
      const mNovo = novo.meses.filter(ehMes), mRef = g.meses.filter(ehMes);
      if (mRef.length) expect(mNovo[mNovo.length - 1], `último mês ${g.titulo}`).toBe(mRef[mRef.length - 1]);
      const todos = mRef.concat(mNovo);
      expect(mNovo.every((m: string) => todos.includes(m))).toBe(true);
      return { ...g, meses: novo.meses };
    };
    if (tela === "bi" && r?.graficos && valor?.graficos) r = { ...r, graficos: r.graficos.map((g: any, i: number) => eixo(g, valor.graficos[i])) };
    if (tela === "inicio" && r?.painel?.tendencia && valor?.painel?.tendencia) r = { ...r, painel: { ...r.painel, tendencia: eixo(r.painel.tendencia, valor.painel.tendencia) } };
    return r;
  };
}

function gravarPayloads(page: import("@playwright/test").Page) {
  const porUrl = new Map<string, string[]>();
  const corpos: { tabela: string; corpo: string }[] = [];
  const porta = new URL(GATEWAY).port;
  page.on("response", async (res) => {
    const u = new URL(res.url());
    if (u.port !== porta || !u.pathname.startsWith("/rest/v1/")) return;
    let corpo = "";
    try { corpo = await res.text(); } catch { corpo = "<sem corpo>"; }
    const params = [...u.searchParams.entries()].sort().map(([k, v]) => `${k}=${v}`).join("&");
    const chave = `${res.request().method()} ${u.pathname}?${params} ${res.status()}`;
    // ids (uuid) e carimbos de data são regerados a cada recriação do banco: entram como "<x>"; o resto do corpo é comparado inteiro
    let norm = corpo;
    try { norm = JSON.stringify(JSON.parse(corpo), (k, v) => (/^(id|.*_id|created_at|updated_at|ultimo_acesso|idempotency_key)$/.test(k) && v !== null ? "<x>" : v)); } catch { /* corpo não-JSON: compara cru */ }
    const h = crypto.createHash("sha256").update(norm).digest("hex").slice(0, 16);
    porUrl.set(chave, [...(porUrl.get(chave) || []), h]);
    corpos.push({ tabela: u.pathname.replace("/rest/v1/", ""), corpo });
  });
  return { lista: () => [...porUrl.entries()].map(([k, v]) => `${k} ${[...v].sort().join(",")}`).sort(), corpos };
}

test.describe("Payloads e V15 por perfil", () => {
  for (const perfil of PERFIS_REDE) {
    for (const tela of TELAS) {
      test(`payload — ${tela.id} — ${perfil}`, async ({ browser }) => {
        const { page, fechar } = await paginaDe(browser, perfil);
        const erros: string[] = [];
        page.on("console", (m) => { if (m.type() === "error") erros.push(m.text().replace(/\d+/g, "#").slice(0, 160)); });
        const p = gravarPayloads(page);
        await abrir(page, tela.url);
        await page.waitForTimeout(800);
        if (MODO === "depois") { fs.mkdirSync(path.join(__dirname, "resultados", "atual"), { recursive: true }); fs.writeFileSync(path.join(__dirname, "resultados", "atual", `f8e-payload-${tela.id}-${perfil}.json`), JSON.stringify(p.lista(), null, 2)); }
        conferirRef(`f8e-payload-${tela.id}-${perfil}`, p.lista());
        if (MODO === "antes") conferirRef(`f8e-console-${tela.id}-${perfil}`, [...new Set(erros)].sort());
        else {
          const ref = JSON.parse(fs.readFileSync(refJson(`f8e-console-${tela.id}-${perfil}`), "utf8")) as string[];
          expect([...new Set(erros)].filter((e) => !ref.includes(e)), "erros de console novos").toEqual([]);
        }
        if (SEM_FIN.includes(perfil)) {
          const texto = await page.locator(".stx-content").innerText();
          expect(texto, "V15: nenhum valor em R$ na tela").not.toMatch(/R\$\s?-?[\d•]/);
          if (perfil !== "custohora") {
            for (const c of p.corpos.filter((x) => TABELAS_FIN.includes(x.tabela.split("?")[0]))) {
              expect(c.corpo.trim(), `V15: ${c.tabela} sem linhas para ${perfil}`).toMatch(/^\[\s*\]$|^$/);
            }
          }
        }
        await fechar();
      });
    }
  }
});

test.describe("Conteúdo por largura e tema (admin)", () => {
  const LARGURAS = [[1920, 1080], [1366, 768], [768, 1024], [390, 844]] as const;
  for (const [w, h] of LARGURAS) {
    for (const tema of ["light", "dark"] as const) {
      test(`largura ${w} ${tema}`, async ({ browser }) => {
        const { page, fechar } = await paginaDe(browser, "admin", { w, h, tema });
        for (const tela of TELAS) {
          await abrir(page, tela.url);
          const v = await tela.extrair(page);
          conferirRef(`f8e-${tela.id}-${w}-${tema}`, v, aprovadas(tela.id, v));
        }
        await fechar();
      });
    }
  }
});

test.describe("Teclado", () => {
  for (const tela of TELAS.filter((t) => t.id !== "custos")) {
    test(`ordem de foco — ${tela.id}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, "admin", { w: 1366, h: 768 });
      await abrir(page, tela.url);
      await page.locator("[data-f7-tela]").first().click({ position: { x: 2, y: 2 } });
      const nomes: string[] = [];
      for (let i = 0; i < 45; i++) {
        await page.keyboard.press("Tab");
        nomes.push(await page.evaluate(() => {
          const a = document.activeElement as HTMLElement | null;
          if (!a || !a.closest("[data-f7-tela]")) return "<fora>";
          return `${a.tagName.toLowerCase()}|${(a.getAttribute("aria-label") || a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 40)}`;
        }));
      }
      // gráficos do recharts (camada acessível) entram como "svg|…" ou "div|" — o número de paradas de foco deve ser o mesmo
      const norm = nomes.map((n) => (n.startsWith("svg|") || /^div\|/.test(n) ? "<grafico>" : n));
      // PIZZA→BARRAS (aprovado, Frente E): a pizza tinha 2 paradas de Tab (superfície + camada de setores, "g|"); o gráfico de
      // barras tem 1 (a superfície; as setas percorrem as barras e abrem o mesmo tooltip — verificado abaixo).
      conferirRef(`f8e-foco-${tela.id}`, norm, (ref: string[]) => {
        if (tela.id !== "bi") return ref;
        const i = ref.indexOf("g|");
        return i < 0 ? ref : [...ref.slice(0, i), ...ref.slice(i + 1), "<fora>"];
      });
      if (tela.id === "bi" && MODO === "depois") {
        const sup = page.locator('[data-f8="categorias-barras"] .recharts-surface');
        await sup.focus();
        const tt = page.locator('[data-f8="categorias-barras"] .stx-chart-tooltip');
        for (const k of ["ArrowRight", "ArrowDown", "ArrowLeft", "ArrowUp"]) { if (await tt.count()) break; await page.keyboard.press(k); await page.waitForTimeout(300); }
        console.log("TECLADO-BARRAS", await sup.evaluate((e) => [document.activeElement === e, e.getAttribute("tabindex"), e.getAttribute("role")].join("|")), await tt.count(), await page.locator(".stx-chart-tooltip").count());
        await expect(tt).toBeVisible();
      }
      await fechar();
    });
  }
});

test.describe("Capturas", () => {
  const CAPS: { nome: string; perfil: PerfilId; url: string; w: number; h: number; tema: "light" | "dark" }[] = [
    { nome: "analise-1920-claro", perfil: "admin", url: "/?aba=bi", w: 1920, h: 1080, tema: "light" },
    { nome: "analise-1920-escuro", perfil: "admin", url: "/?aba=bi", w: 1920, h: 1080, tema: "dark" },
    { nome: "analise-1366-claro", perfil: "financeiro", url: "/?aba=bi", w: 1366, h: 768, tema: "light" },
    { nome: "faturamento-1366-escuro", perfil: "admin", url: "/?aba=faturamento", w: 1366, h: 768, tema: "dark" },
    { nome: "inicio-mes-parcial-1920-claro", perfil: "admin", url: "/", w: 1920, h: 1080, tema: "light" },
    { nome: "inicio-sem-financeiro-1366-claro", perfil: "semfin", url: "/", w: 1366, h: 768, tema: "light" },
    { nome: "analise-sem-financeiro-1366-escuro", perfil: "semfin", url: "/?aba=bi", w: 1366, h: 768, tema: "dark" },
    { nome: "inicio-390-escuro", perfil: "admin", url: "/", w: 390, h: 844, tema: "dark" },
    { nome: "analise-390-claro", perfil: "admin", url: "/?aba=bi", w: 390, h: 844, tema: "light" },
    { nome: "analise-768-claro", perfil: "admin", url: "/?aba=bi", w: 768, h: 1024, tema: "light" },
  ];
  for (const c of CAPS) {
    test(`captura ${c.nome}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, c.perfil, { w: c.w, h: c.h, tema: c.tema });
      await abrir(page, c.url);
      await page.waitForTimeout(1200);
      fs.mkdirSync(PASTA_CAP, { recursive: true });
      await page.screenshot({ path: path.join(PASTA_CAP, `${MODO}-${c.nome}.png`), fullPage: true, animations: "disabled" });
      await fechar();
    });
  }
});

// ---------- Só DEPOIS: checagens das mudanças visuais da Frente E ----------
test.describe("Frente E — depois", () => {
  test.skip(MODO === "antes", "só depois");

  test("custos por categoria em barras = mesma lista, ordem e valores da tela Custos (dez/2026)", async ({ browser }) => {
    const { page, fechar } = await paginaDe(browser, "admin", { w: 1920, h: 1080 });
    await abrir(page, "/?aba=bi");
    const barras = page.locator('[data-f8="categorias-barras"]');
    await expect(barras).toBeVisible();
    const nomes = await barras.locator(".recharts-cartesian-axis-tick-value").evaluateAll((els) => els.map((e) => (e.textContent || "").replace(/\s+/g, " ").trim()));
    const valores = await barras.locator(".recharts-label-list text").evaluateAll((els) => els.map((e) => (e.textContent || "").replace(/\s+/g, " ").trim()));
    const ref = JSON.parse(fs.readFileSync(refJson("custos-admin"), "utf8")).categorias.itens as string[][];
    // o eixo quebra nomes longos em 2 linhas (tspans): compara sem espaços
    const semEsp = (x: string) => x.replace(/\s/g, "");
    expect(nomes.map(semEsp), "categorias (mesma ordem: maior → menor)").toEqual(ref.map((i) => semEsp(i[0])));
    expect(valores, "valor ao fim de cada barra").toEqual(ref.map((i) => i[1]));
    // tooltip continua: passa o mouse sobre a 1ª barra
    await barras.locator(".recharts-bar-rectangle").first().hover();
    await expect(page.locator(".stx-chart-tooltip").first()).toContainText(ref[0][0]);
    await expect(page.locator(".stx-chart-tooltip").first()).toContainText(ref[0][1]);
    await fechar();
  });

  test("Início: mês em andamento sinalizado; conceitos com origem explícita", async ({ browser }) => {
    const { page, fechar } = await paginaDe(browser, "admin", { w: 1366, h: 768 });
    await abrir(page, "/");
    await expect(page.locator('[data-f8="periodo"]')).toContainText("Dezembro de 2026");
    await expect(page.locator('[data-f8="periodo"]')).toContainText("Mês em andamento");
    await expect(page.locator('[data-f8="periodo"]')).toContainText("01/12/2026");
    await expect(page.locator('[data-f8="nota-parcial"]')).toContainText("Dez/26 está em andamento");
    expect(await page.locator('[data-f8="dica"]').allInnerTexts()).toHaveLength(3);
    await fechar();
    // mês sem faturamento (jan/2027): faixa continua, sem afirmar comparação
    const s = await paginaDe(browser, "admin", { w: 1366, h: 768, agora: new Date("2027-01-12T10:30:00-03:00") });
    await abrir(s.page, "/");
    await expect(s.page.locator('[data-f8="periodo"]')).toContainText("Janeiro de 2027");
    await expect(s.page.locator('[data-f8="periodo"]')).not.toContainText("as variações comparam");
    await s.fechar();
  });

  for (const tema of ["light", "dark"] as const) {
    test(`contraste AA de eixos, legendas e séries — ${tema}`, async ({ browser }) => {
      const { page, fechar } = await paginaDe(browser, "admin", { w: 1920, h: 1080, tema });
      const falhas: string[] = [];
      for (const url of ["/", "/?aba=bi"]) {
        await abrir(page, url);
        falhas.push(...await page.evaluate(() => {
          const rgb = (c: string) => { const m = c.match(/\d+(\.\d+)?/g)!.map(Number); return m.slice(0, 3); };
          const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
          const lum = ([r, g, b]: number[]) => { const f = (v: number) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
          const cr = (a: number[], b: number[]) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
          const out: string[] = [];
          for (const g of document.querySelectorAll(".pxf-grafico")) {
            const fundo = rgb(getComputedStyle(g).backgroundColor);
            for (const t of g.querySelectorAll(".recharts-cartesian-axis-tick-value, .recharts-label")) {
              const f = t.getAttribute("fill") || getComputedStyle(t).fill; const c = f.startsWith("#") ? hex(f) : rgb(f);
              if (cr(c, fundo) < 4.5) out.push(`texto ${t.textContent} ${f} ${cr(c, fundo).toFixed(2)}`);
            }
            for (const t of g.querySelectorAll(".recharts-legend-item-text span, .pxf-legenda span")) {
              const c = rgb(getComputedStyle(t).color); if (cr(c, fundo) < 4.5) out.push(`legenda ${t.textContent} ${cr(c, fundo).toFixed(2)}`);
            }
            for (const m of g.querySelectorAll(".recharts-bar-rectangle path, .recharts-line-curve, .recharts-area-curve")) {
              const f = m.getAttribute("fill") && m.getAttribute("fill") !== "none" ? m.getAttribute("fill")! : m.getAttribute("stroke")!;
              if (!f || !f.startsWith("#")) continue;
              if (cr(hex(f), fundo) < 3) out.push(`marca ${f} ${cr(hex(f), fundo).toFixed(2)}`);
            }
          }
          return out;
        }));
      }
      expect([...new Set(falhas)], "contraste: texto ≥ 4,5:1, marcas ≥ 3:1").toEqual([]);
      await fechar();
    });
  }
});
