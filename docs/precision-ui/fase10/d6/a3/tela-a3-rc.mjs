// A3 (porte rc2, tela redesenhada) — teste de TELA da Capacidade (Playwright, só leitura) contra o app local 127.0.0.1:3103 -> gateway local 54322 -> PostgREST 54332 (cópia local).
// Para cada perfil: entra, abre /capacidade, navega para as semanas pedidas e lê a tabela "Alocação por produto"
// (produto, previsto, alocado, situação), os 4 números do topo e o rótulo da ordenação. Captura TODA resposta de rede
// (REST/RPC do gateway e /api do app) e procura chave financeira com valor. Grava só textos de quantidade, nomes e contagens.
// Uso (no worktree que tem @playwright/test): PLAYWRIGHT_BROWSERS_PATH=0 node tela-a3.mjs <arquivoSenha> <saida.json> <dirCapturas>
import { chromium } from "@playwright/test";
import fs from "node:fs";
const [arqSenha, saida, dirCap] = process.argv.slice(2);
const SENHA = fs.readFileSync(arqSenha, "utf8").trim();
const APP = "http://127.0.0.1:3103";
const PERFIS = ["d6-admin", "d6-so-capacidade", "d6-capac-financeiro", "d6-capac-previsao", "d6-operador", "d6-so-financeiro"];
const SEMANAS = ["2026-11-02", "2026-10-26", "2026-08-31", "2026-11-30"]; // 30/11 = rotas alternativas
const CHAVE_FIN = /"(valor_unitario|valorUnitario|valor_unitario_produto_vigente|preco[A-Za-z_]*|custo[A-Za-z_]*|margem[A-Za-z_]*|lucro[A-Za-z_]*|receita[A-Za-z_]*|salario[A-Za-z_]*|lucroHora|ordemPrioridade|rank|score)"\s*:\s*(-?\d|")/i;
const segundaDe = (iso) => new Date(`${iso}T12:00:00Z`);
const browser = await chromium.launch();
const resultado = {};
for (const email of PERFIS) {
  const ctx = await browser.newContext({ viewport: { width: 1600, height: 1000 } });
  const page = await ctx.newPage();
  const rede = { respostas: 0, comChaveFinanceira: [], api: [] };
  page.on("response", async (r) => {
    const u = new URL(r.url());
    if (!(u.port === "54322" || u.pathname.startsWith("/api/"))) return;
    rede.respostas++;
    let corpo = ""; try { corpo = await r.text(); } catch { /* sem corpo */ }
    if (CHAVE_FIN.test(corpo)) rede.comChaveFinanceira.push(`${r.status()} ${u.pathname}`);
    if (u.pathname.startsWith("/api/capacidade")) rede.api.push({ caminho: u.pathname, status: r.status(), cacheControl: r.headers()["cache-control"] || null, chaves: [...new Set(corpo.match(/"[A-Za-z_]+":/g) || [])].length });
  });
  await page.goto(`${APP}/capacidade`);
  await page.locator('input[type="email"], input[type="text"]').first().fill(`${email}@e2e.invalid`);
  await page.locator('input[type="password"]').fill(SENHA);
  await page.locator("button.stx-btn-primary").click();
  await page.waitForTimeout(6000);
  const corpoTexto = await page.locator("body").innerText();
  const porSemana = {};
  if (!/Alocação por produto|Capacidade semanal|Nenhum item previsto|Calculando a alocação/i.test(corpoTexto)) {
    resultado[email] = { acesso: false, trecho: corpoTexto.replace(/\d/g, "#").slice(0, 120), rede };
    await page.screenshot({ path: `${dirCap}/a3-${email}-sem-acesso.png` });
    await ctx.close(); continue;
  }
  // semana atual da tela = segunda-feira de hoje; navega com ‹ até cada semana pedida
  let atual = null;
  for (const alvo of SEMANAS) {
    const hoje = new Date(); const dow = (hoje.getDay() + 6) % 7; const seg = new Date(Date.UTC(hoje.getFullYear(), hoje.getMonth(), hoje.getDate() - dow, 12));
    if (atual === null) atual = seg;
    const passos = Math.round((segundaDe(alvo) - atual) / (7 * 864e5));
    const botao = page.locator(".px-week__btn").nth(passos < 0 ? 0 : 1);
    for (let i = 0; i < Math.abs(passos); i++) await botao.click();
    atual = segundaDe(alvo);
    await page.waitForFunction(() => !document.body.innerText.includes("Calculando a alocação"), null, { timeout: 30000 }).catch(() => {});
    await page.waitForTimeout(800);
    const linhas = await page.locator("[data-testid=cap-alocacao-linha]").evaluateAll((els) => els.map((e) => { const t = (k) => (e.querySelector(`[data-testid=${k}]`)?.textContent || "").trim(); return [t("produto"), t("lucro"), t("previsto"), t("alocado"), t("situacao")]; }));
    const topo = await page.locator("[data-testid=cap-numero-valor]").allTextContents();
    const rotulo = await page.locator("[data-testid=cap-alocacao-ref]").first().textContent().catch(() => null);
    const txt = await page.locator("body").innerText();
    porSemana[alvo] = {
      linhas: linhas.map((l) => ({ produto: l[0], lucroHoraVisivel: l[1] !== "", previsto: l[2], alocado: l[3], situacao: l[4] })),
      topo, rotulo, indisponivel: /INDICADOR TEMPORARIAMENTE INDISPONÍVEL/.test(txt), erro: /Não foi possível calcular a alocação/.test(txt),
      rs: (txt.match(/R\$/g) || []).length, lucroTexto: (txt.match(/lucro/gi) || []).length,
    };
    await page.screenshot({ path: `${dirCap}/a3-${email}-${alvo}.png`, fullPage: true });
  }
  resultado[email] = { acesso: true, semanas: porSemana, rede };
  await ctx.close();
}
await browser.close();
fs.writeFileSync(saida, JSON.stringify(resultado, null, 1));
console.log("ok");
