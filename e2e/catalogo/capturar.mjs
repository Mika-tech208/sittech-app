// Captura PNGs REAIS do catálogo do design system (/dev/precision-ui) em tema claro e escuro, desktop e tablet,
// e alguns estados interativos (foco por teclado, hover, diálogo aberto). Dados 100% sintéticos.
// Uso: PLAYWRIGHT_BROWSERS_PATH=0 node e2e/catalogo/capturar.mjs  (Next dev em 127.0.0.1:3100)
import { chromium } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

const BASE = "http://127.0.0.1:3100/dev/precision-ui";
const SAIDA = path.resolve("docs/precision-ui/imagens-design-system");
fs.mkdirSync(SAIDA, { recursive: true });

const ALVOS = [
  ["01-catalogo-geral", "", "desktop"],
  ["02-tokens", "tokens", "desktop"],
  ["03-fundamentais-botoes", "botoes", "desktop"],
  ["04-fundamentais-campos-formularios", "campos", "desktop"],
  ["05-fundamentais-selecao", "selecao", "desktop"],
  ["06-estados-e-feedback-mensagens", "mensagens", "desktop"],
  ["07-estados-carregando-vazio-erro", "estados", "desktop"],
  ["08-modais-dialogo-e-gaveta", "sobreposicoes", "desktop"],
  ["09-abas", "abas", "desktop"],
  ["10-cabecalhos", "cabecalhos", "desktop"],
  ["11-tabela", "tabela", "desktop"],
  ["12-indicadores-metricas", "metricas", "desktop"],
  ["13-industrial-console", "console", "desktop"],
  ["14-industrial-reguas-capacidade", "reguas", "desktop"],
  ["15-industrial-estados-operacionais", "status", "desktop"],
  ["16-toque-maquinas-tablet", "maquinas", "tablet"],
  ["17-industrial-processo-e-rotas", "fluxo", "desktop"],
  ["18-seletores-periodo-semana", "seletores", "desktop"],
  ["19-grade-de-escala", "escala", "desktop"],
  ["20-valores-extremos-e-textos-longos", "extremos", "desktop"],
  ["21-catalogo-geral-tablet", "", "tablet"],
  ["22-catalogo-geral-celular", "", "celular"],
];
const TELAS = { desktop: { width: 1440, height: 900 }, tablet: { width: 1024, height: 1366 }, celular: { width: 390, height: 844 } };

const navegador = await chromium.launch();
const erros = [];
async function pagina(tela) {
  const ctx = await navegador.newContext({ viewport: TELAS[tela], deviceScaleFactor: 1, locale: "pt-BR", hasTouch: tela !== "desktop" });
  const p = await ctx.newPage();
  await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { erros.push("EXTERNO " + r.request().url()); return r.abort(); });
  p.on("pageerror", (e) => erros.push(String(e.message)));
  p.on("console", (m) => { if (m.type() === "error") erros.push("console: " + m.text()); });
  return p;
}
for (const tema of ["claro", "escuro"]) {
  for (const [nome, secao, tela] of ALVOS) {
    const p = await pagina(tela);
    const qs = new URLSearchParams({ ...(secao ? { secao } : {}), ...(tema === "escuro" ? { tema: "escuro" } : {}) });
    await p.goto(`${BASE}?${qs}`, { waitUntil: "load" });
    await p.waitForTimeout(1200);
    await p.screenshot({ path: path.join(SAIDA, `${nome}-${tema}.png`), fullPage: true });
    await p.context().close();
  }
  // estados interativos reais
  const p = await pagina("desktop");
  await p.goto(`${BASE}?secao=botoes${tema === "escuro" ? "&tema=escuro" : ""}`);
  await p.waitForTimeout(800);
  for (let i = 0; i < 6; i++) await p.keyboard.press("Tab");
  await p.screenshot({ path: path.join(SAIDA, `23-foco-teclado-${tema}.png`), fullPage: false });
  await p.goto(`${BASE}?secao=sobreposicoes${tema === "escuro" ? "&tema=escuro" : ""}`);
  await p.waitForTimeout(800);
  const abrir = p.getByRole("button", { name: /abrir.*di[aá]logo|abrir diálogo|Abrir/i }).first();
  if (await abrir.count()) { await abrir.click(); await p.waitForTimeout(600); await p.screenshot({ path: path.join(SAIDA, `24-dialogo-aberto-${tema}.png`) }); }
  await p.context().close();
}
await navegador.close();
fs.writeFileSync(path.join(SAIDA, "_erros-durante-captura.txt"), erros.join("\n") || "(nenhum)");
console.log("ok", fs.readdirSync(SAIDA).filter((f) => f.endsWith(".png")).length, "imagens; erros:", erros.length);
