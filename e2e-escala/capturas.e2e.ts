// CAPTURAS antes (988cc99) × depois (redesign): mesma lista, mesmos dados, perfil, semana, dia e relógio.
// E2E_PREFIXO=antes|depois grava em <PASTA_IMAGENS>/<prefixo>/. E2E_COMPARAR=1 monta <PASTA_IMAGENS>/lado-a-lado/ a partir das duas pastas.
import fs from "node:fs";
import path from "node:path";
import { test, expect, novaPagina, abrirEscala, avancarSemanas, escolherDia, psqlArquivo, PREFIXO, PASTA_IMAGENS, type PerfilId } from "./comum";
import type { Page } from "@playwright/test";

test.describe.configure({ mode: "serial" });

type Cap = {
  nome: string; perfil?: PerfilId; w: number; h: number; tema?: "light" | "dark"; inteira?: boolean; semana?: number; dia?: string;
  cenario?: "legado" | "fechamento-ativo" | "avisos"; antes?: (p: Page) => Promise<void>; abrir?: (p: Page) => Promise<void>; soDepois?: boolean;
};

const D = 1920, H = 1080;
const abrirTroca = async (p: Page) => {
  const linha = p.getByRole("row").filter({ has: p.getByText("Pessoa Sintética 01", { exact: true }) });
  await linha.getByRole("button").first().click();
  await p.getByLabel("Trocar com").selectOption({ index: 1 });
  await p.getByLabel("Motivo da troca (obrigatório)").fill("pedido do supervisor");
};
const abrirBloqueio = async (p: Page) => {
  await p.locator('[data-testid="esc-recurso"], .stx-esc-painel .stx-esc-linha').filter({ has: p.getByText("Embalagem 17", { exact: true }) })
    .getByRole("button", { name: "Tornar indisponível" }).click();
  await p.getByLabel("Observação (opcional)").fill("rolamento com ruído");
};
const abrirPdf = async (p: Page) => {
  await p.getByRole("button", { name: /^GERAR PDF/ }).click();
  await expect(p.getByRole("button", { name: /^Escala planejada \(nova versão v\d+\)$/ })).toBeEnabled({ timeout: 60_000 });
};
const rolarAte = (sel: string) => async (p: Page) => { await p.locator(sel).first().scrollIntoViewIfNeeded(); await p.waitForTimeout(300); };

const CAPS: Cap[] = [
  { nome: "01-1920-claro", w: D, h: H, tema: "light" },
  { nome: "02-1920-escuro", w: D, h: H, tema: "dark" },
  { nome: "03-1366-claro", w: 1366, h: 768, tema: "light" },
  { nome: "04-1366-escuro", w: 1366, h: 768, tema: "dark" },
  { nome: "05-tablet-768x1024-claro", w: 768, h: 1024, tema: "light" },
  { nome: "06-tablet-768x1024-escuro", w: 768, h: 1024, tema: "dark" },
  { nome: "07-grade-16-pagina-inteira", w: D, h: H, tema: "light", inteira: true },
  { nome: "08-grade-25-07-12", w: D, h: H, tema: "light", semana: 1, inteira: true },
  { nome: "09-grade-50-14-12", w: D, h: H, tema: "light", semana: 2, inteira: true },
  { nome: "10-estados-legado-concluido-andamento-futuro", w: D, h: H, tema: "light", cenario: "legado" },
  { nome: "11-estados-liberado-x-estimado-selo", w: D, h: H, tema: "light", cenario: "fechamento-ativo" },
  { nome: "12-avisos-fila", w: D, h: H, tema: "light", cenario: "avisos" },
  { nome: "13-previsao-sem-escala-21-12", w: D, h: H, tema: "light", semana: 3 },
  { nome: "14-sem-previsao-28-12", w: D, h: H, tema: "light", semana: 4 },
  { nome: "15-so-escala-sem-pdf", perfil: "escala", w: D, h: H, tema: "light" },
  { nome: "16-acesso-negado", perfil: "semperm", w: D, h: H, tema: "light" },
  { nome: "17-modal-troca", w: D, h: H, tema: "light", cenario: "legado", semana: 1, antes: abrirTroca },
  { nome: "18-modal-troca-escuro", w: D, h: H, tema: "dark", cenario: "legado", semana: 1, antes: abrirTroca },
  { nome: "19-modal-tornar-indisponivel", w: D, h: H, tema: "light", antes: abrirBloqueio },
  { nome: "20-modal-pdf", w: D, h: H, tema: "light", antes: abrirPdf },
  { nome: "21-modal-pdf-escuro", w: D, h: H, tema: "dark", antes: abrirPdf },
  { nome: "22-nomes-longos-1366", w: 1366, h: 768, tema: "light", dia: "qua., 02/12" },
  { nome: "23-alertas-e-recursos-1920", w: D, h: H, tema: "light", antes: rolarAte('[data-testid="esc-alertas"], .stx-esc-painel h2') },
  { nome: "24-tablet-modal-troca", w: 768, h: 1024, tema: "light", cenario: "legado", semana: 1, antes: abrirTroca },
  { nome: "25-1366-escuro-legado", w: 1366, h: 768, tema: "dark", cenario: "legado" },
  { nome: "26-tablet-escuro-grade-25", w: 768, h: 1024, tema: "dark", semana: 1 },
];

if (!process.env.E2E_COMPARAR) {
  for (const c of CAPS) {
    test(`captura ${c.nome}`, async ({ browser }) => {
      if (c.soDepois && PREFIXO === "antes") test.skip();
      const pasta = path.join(PASTA_IMAGENS, PREFIXO);
      fs.mkdirSync(pasta, { recursive: true });
      if (c.cenario) psqlArquivo(`cenario-${c.cenario}.sql`);
      try {
        const { ctx, page } = await novaPagina(browser, c.perfil ?? "admin", { w: c.w, h: c.h, tema: c.tema });
        if (c.cenario === "avisos") await page.route("**/api/escala/processar", (r) => r.fulfill({ status: 200, body: "{}" }));
        if (c.perfil === "semperm") { await page.goto("/escala-producao"); await page.waitForTimeout(4000); } else await abrirEscala(page);
        await page.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
        if (c.semana) await avancarSemanas(page, c.semana);
        if (c.dia) await escolherDia(page, c.dia);
        if (c.antes) await c.antes(page);
        await page.mouse.move(c.w - 2, c.h - 2);
        await page.waitForTimeout(500);
        await page.screenshot({ path: path.join(pasta, `${c.nome}.png`), fullPage: !!c.inteira });
        await ctx.close();
      } finally {
        if (c.cenario === "avisos") psqlArquivo("limpar-avisos.sql");
        else if (c.cenario) psqlArquivo("restaurar-cenario.sql");
      }
    });
  }
} else {
  test("monta antes × depois lado a lado", async ({ browser }) => {
    const saida = path.join(PASTA_IMAGENS, "lado-a-lado");
    fs.mkdirSync(saida, { recursive: true });
    const page = await (await browser.newContext({ viewport: { width: 1600, height: 900 } })).newPage();
    for (const arq of fs.readdirSync(path.join(PASTA_IMAGENS, "depois")).filter((f) => f.endsWith(".png"))) {
      const a = path.join(PASTA_IMAGENS, "antes", arq);
      if (!fs.existsSync(a)) continue;
      const img = (p: string) => `data:image/png;base64,${fs.readFileSync(p).toString("base64")}`;
      await page.setContent(`<html><body style="margin:0;background:#2b2b28;font:600 15px system-ui;color:#f4f4f1">
        <div style="display:flex;gap:16px;padding:12px;align-items:flex-start">
        <figure style="margin:0;flex:1"><figcaption style="padding:0 0 6px">ANTES — 988cc99 · ${arq}</figcaption><img src="${img(a)}" style="width:100%;display:block"></figure>
        <figure style="margin:0;flex:1"><figcaption style="padding:0 0 6px">DEPOIS — Precision UI (Fase 6)</figcaption><img src="${img(path.join(PASTA_IMAGENS, "depois", arq))}" style="width:100%;display:block"></figure>
        </div></body></html>`);
      await page.waitForTimeout(150);
      await page.screenshot({ path: path.join(saida, arq), fullPage: true });
    }
  });
}
