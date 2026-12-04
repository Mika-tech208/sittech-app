// Capturas do DEPOIS (Precision UI — Fase 5) em C:\Dev\Sittech-Fase5\previsao. Filtro opcional: $env:CAP="parte-do-nome".
// Só lê a tela (o formulário de novo item é aberto e NÃO é salvo; o modal de ajuste é aberto e não é confirmado).
import type { Page } from "@playwright/test";
import { test, capturar, SEMANAS, expandirStatus, type Captura } from "./comum";
import { entrarSimulacao, ocultarValores } from "./cenarios";

const ate = (sel: string) => async (p: Page) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.evaluate(() => window.scrollBy(0, -80)); await p.waitForTimeout(200); };
const novoItem = async (p: Page) => {
  await p.getByRole("button", { name: "+ Novo item" }).first().click();
  const sel = p.locator("select").filter({ has: p.locator("option", { hasText: "Selecione um produto…" }) }).first();
  await sel.selectOption((await sel.locator("option", { hasText: "Sintético P — Três etapas" }).getAttribute("value"))!);
  await p.getByPlaceholder("Ex: 10").first().fill("9000");
  await p.waitForTimeout(400);
  await ate(".stx-form")(p);
};
const editarItem = async (p: Page) => { await p.locator(":is(.stx-entry, [data-pv-linha])", { hasText: "Sintético P — Gargalo" }).getByTitle("Editar").first().click(); await p.waitForTimeout(400); await ate(".stx-form")(p); };
const modalAjuste = async (p: Page) => { await expandirStatus(p); await p.getByRole("button", { name: "AJUSTAR PARA CAPACIDADE" }).click(); await p.waitForTimeout(400); };
const fotoAmpliada = async (p: Page) => { await p.locator(":is(.stx-entry, [data-pv-linha])").first().getByTitle("Ver foto").click(); await p.waitForTimeout(400); };
const simulacao = async (p: Page) => { await entrarSimulacao(p); await p.locator(".stx-simulacao-input").first().fill("2000"); await p.waitForTimeout(600); };
const cobertura = async (p: Page) => { await p.getByRole("button", { name: "Cobertura da equipe" }).click(); await p.getByRole("button", { name: "Analisar cobertura" }).click(); await p.getByText(/Analisando…/).waitFor({ state: "detached", timeout: 90_000 }).catch(() => {}); await p.waitForTimeout(1200); await ate(".stx-cob-pct, .pxpv-col--cobertura, #pxpv-dom-capacidade-equipe")(p); };
const capacidade = async (p: Page) => { await expandirStatus(p); await ate("[data-dominio=capacidade]")(p); };
const andamento = ate("section[data-dominio=andamento], .pxpv-itens");

const A = SEMANAS.atingivel, G = SEMANAS.naoAtingivel, R = SEMANAS.rotas;
const CAPTURAS: Captura[] = [
  { nome: "01-previsao-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: A },
  { nome: "02-previsao-1920-escuro", perfil: "admin", w: 1920, h: 1080, tema: "dark", semana: A },
  { nome: "03-previsao-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: A },
  { nome: "04-previsao-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark", semana: A },
  { nome: "05-pagina-inteira-atingivel-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, semana: A, antes: expandirStatus },
  { nome: "06-pagina-inteira-gargalos-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, semana: G, antes: expandirStatus },
  { nome: "07-pagina-inteira-rotas-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, semana: R, antes: expandirStatus },
  { nome: "08-pagina-inteira-gargalos-1920-escuro", perfil: "admin", w: 1920, h: 1080, tema: "dark", inteira: true, semana: G, antes: expandirStatus },
  { nome: "09-capacidade-gargalos-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: G, antes: capacidade },
  { nome: "10-andamento-atingivel-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: A, antes: andamento },
  { nome: "11-rotas-indisponivel-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: R },
  { nome: "12-simulacao-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: G, antes: simulacao },
  { nome: "13-simulacao-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark", semana: G, antes: simulacao },
  { nome: "14-formulario-novo-item-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: A, antes: novoItem },
  { nome: "15-formulario-editar-item-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: G, antes: editarItem },
  { nome: "16-modal-ajustar-capacidade-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: G, antes: modalAjuste },
  { nome: "17-modal-foto-ampliada-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: A, antes: fotoAmpliada },
  { nome: "18-modal-foto-ampliada-1366-escuro", perfil: "admin", w: 1366, h: 768, tema: "dark", semana: A, antes: fotoAmpliada },
  { nome: "19-cobertura-analisada-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: SEMANAS.legado, antes: cobertura },
  { nome: "20-semana-vazia-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", semana: SEMANAS.vazia },
  { nome: "21-legado-pagina-inteira-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, semana: SEMANAS.legado },
  { nome: "22-sem-financeiro-pagina-inteira-1920-claro", perfil: "previsao", w: 1920, h: 1080, tema: "light", inteira: true, semana: A, antes: expandirStatus },
  { nome: "23-valores-ocultos-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", semana: A, antes: ocultarValores },
  { nome: "24-tablet-768-claro", perfil: "admin", w: 768, h: 1024, tema: "light", semana: A },
  { nome: "25-tablet-768-pagina-inteira-claro", perfil: "admin", w: 768, h: 1024, tema: "light", inteira: true, semana: G, antes: expandirStatus },
  { nome: "26-smartphone-390-claro", perfil: "admin", w: 390, h: 844, tema: "light", semana: A },
  { nome: "27-smartphone-390-escuro", perfil: "admin", w: 390, h: 844, tema: "dark", semana: A },
  { nome: "28-smartphone-390-pagina-inteira-claro", perfil: "admin", w: 390, h: 844, tema: "light", inteira: true, semana: A },
  // refino (Fase 5b): mesmas capturas nos dois códigos (integração 988cc99 = antes/, refino = depois/)
  { nome: "40-tablet-768-escuro", perfil: "admin", w: 768, h: 1024, tema: "dark", semana: A },
  { nome: "41-pagina-inteira-gargalos-1366-claro", perfil: "admin", w: 1366, h: 768, tema: "light", inteira: true, semana: G, antes: expandirStatus },
  { nome: "42-pagina-inteira-simulacao-1920-claro", perfil: "admin", w: 1920, h: 1080, tema: "light", inteira: true, semana: G, antes: simulacao },
  { nome: "43-pagina-inteira-rotas-1920-escuro", perfil: "admin", w: 1920, h: 1080, tema: "dark", inteira: true, semana: R, antes: expandirStatus },
  { nome: "44-smartphone-390-pagina-inteira-escuro", perfil: "admin", w: 390, h: 844, tema: "dark", inteira: true, semana: G },
  { nome: "45-pagina-inteira-financeiro-1920-claro", perfil: "financeiro", w: 1920, h: 1080, tema: "light", inteira: true, semana: A, antes: expandirStatus },
  { nome: "46-simulacao-390-claro", perfil: "admin", w: 390, h: 844, tema: "light", semana: G, antes: simulacao },
];

test("capturas da tela de Previsão", async ({ browser }) => {
  test.setTimeout(1_800_000);
  const filtro = process.env.CAP;
  for (const c of CAPTURAS) if (!filtro || new RegExp(filtro).test(c.nome)) await capturar(browser, c);
});

// Refino (Fase 5b): antes (integração 988cc99) × depois (refino), mesmo nome de captura nas pastas antes/ e depois/ de
// E2E_PASTA_COMPARAR; grava comparacoes/<nome>.png e alturas-comparadas.json (altura total da página antes × depois).
test("comparações refino antes × depois", async ({ page }) => {
  const raiz = process.env.E2E_PASTA_COMPARAR;
  test.skip(!raiz, "só com E2E_PASTA_COMPARAR");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const a = JSON.parse(fs.readFileSync(path.join(raiz!, "antes", "alturas.json"), "utf8"));
  const d = JSON.parse(fs.readFileSync(path.join(raiz!, "depois", "alturas.json"), "utf8"));
  fs.mkdirSync(path.join(raiz!, "comparacoes"), { recursive: true });
  const tabela: Record<string, unknown> = {};
  for (const nome of Object.keys(d).filter((n) => a[n])) {
    tabela[nome] = { antes: a[nome].altura, depois: d[nome].altura, reducaoPct: Math.round((1 - d[nome].altura / a[nome].altura) * 1000) / 10 };
    const b64 = (pasta: string) => fs.readFileSync(path.join(raiz!, pasta, `${nome}.png`)).toString("base64");
    await page.setViewportSize({ width: 2000, height: 800 });
    await page.setContent(`<body style="margin:0;font:600 22px Arial;background:#fff;display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px;align-items:start">
      <div><p style="margin:0 0 8px">ANTES — integração 988cc99 · altura ${a[nome].altura}px</p><img style="width:100%;border:1px solid #ccc" src="data:image/png;base64,${b64("antes")}"></div>
      <div><p style="margin:0 0 8px">DEPOIS — refino Fase 5b · altura ${d[nome].altura}px</p><img style="width:100%;border:1px solid #ccc" src="data:image/png;base64,${b64("depois")}"></div></body>`);
    await page.screenshot({ path: path.join(raiz!, "comparacoes", `${nome}.png`), fullPage: true });
  }
  fs.writeFileSync(path.join(raiz!, "alturas-comparadas.json"), JSON.stringify(tabela, null, 2));
});

// Antes × depois lado a lado (mesmos dados, mesmo tamanho de tela), montado a partir das imagens já gravadas.
test("comparações antes × depois", async ({ page }) => {
  test.skip(!!process.env.E2E_PASTA_COMPARAR, "refino usa a comparação acima");
  const fs = await import("node:fs");
  const path = await import("node:path");
  const { PASTA_IMAGENS } = await import("./comum");
  const pares = [
    ["antes-01-previsao-1920-claro", "01-previsao-1920-claro", "30-antes-depois-1920-claro"],
    ["antes-02-previsao-1920-escuro", "02-previsao-1920-escuro", "31-antes-depois-1920-escuro"],
    ["antes-03-previsao-1366-claro", "03-previsao-1366-claro", "32-antes-depois-1366-claro"],
    ["antes-04-pagina-inteira-atingivel-1920-claro", "05-pagina-inteira-atingivel-1920-claro", "33-antes-depois-pagina-inteira-atingivel"],
    ["antes-05-pagina-inteira-gargalos-1920-claro", "06-pagina-inteira-gargalos-1920-claro", "34-antes-depois-pagina-inteira-gargalos"],
    ["antes-06-pagina-inteira-rotas-1920-claro", "07-pagina-inteira-rotas-1920-claro", "35-antes-depois-pagina-inteira-rotas"],
    ["antes-07-tablet-768", "24-tablet-768-claro", "36-antes-depois-tablet-768"],
    ["antes-08-smartphone-390", "26-smartphone-390-claro", "37-antes-depois-smartphone-390"],
  ];
  for (const [a, d, saida] of pares) {
    const b64 = (n: string) => fs.readFileSync(path.join(PASTA_IMAGENS, `${n}.png`)).toString("base64");
    await page.setViewportSize({ width: 2000, height: 800 });
    await page.setContent(`<body style="margin:0;font:600 22px Arial;background:#fff;display:grid;grid-template-columns:1fr 1fr;gap:16px;padding:16px;align-items:start">
      <div><p style="margin:0 0 8px">ANTES (feat/precision-ui-produtos)</p><img style="width:100%;border:1px solid #ccc" src="data:image/png;base64,${b64(a)}"></div>
      <div><p style="margin:0 0 8px">DEPOIS (Precision UI — Fase 5)</p><img style="width:100%;border:1px solid #ccc" src="data:image/png;base64,${b64(d)}"></div></body>`);
    await page.screenshot({ path: path.join(PASTA_IMAGENS, `${saida}.png`), fullPage: true });
  }
});
