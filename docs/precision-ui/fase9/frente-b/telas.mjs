// Fase 9 / Frente B — varredura de TELAS por perfil (app local 127.0.0.1:3101 -> gateway 54323). Só ambiente LOCAL.
// Para cada perfil × rota: entra pela tela de login, abre a rota e registra SÓ contagens e hashes (nenhum valor):
//   bloqueio (texto "Acesso restrito"/"não tem permissão"), nº de "R$", nº de "R$ 0,00", nº de "—", frases de risco,
//   e na REDE: respostas REST/RPC/api com chaves monetárias não nulas (nº de valores) — prova de que o dado nem chega.
// Uso: PLAYWRIGHT_BROWSERS_PATH=0 node telas.mjs <arquivo .env com E2E_SENHA_TESTE> <rótulo> <perfis,sep,vírgula> <rotas,sep,vírgula>
import fs from "node:fs";
import crypto from "node:crypto";
import { chromium } from "playwright-core";

const [arqEnv, rotulo, perfisArg, rotasArg] = process.argv.slice(2);
const env = Object.fromEntries(fs.readFileSync(arqEnv, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const BASE = process.env.BASE || "http://127.0.0.1:3101";
if (!/^http:\/\/127\.0\.0\.1:/.test(BASE)) throw new Error("TRAVA: app não local");
const perfis = perfisArg.split(","), rotas = rotasArg.split(",");
const DINHEIRO = /^(valor|valor_unitario|salario_base|custo_.*|produto_valor_unitario|valor_atribuido_operacao|custo_fixo_total|custo_funcionarios_total|valor_unitario_produto_vigente)$/;
const FRASES = { margem100: /margem de 100|100%\s*de margem|margem\s*100\s*%/i, lucroHora: /lucro\s*\/\s*hora|lucro por hora/i, equilibrio: /ponto de equil[ií]brio/i, jaCobre: /já cobre o ponto de equil/i, na: /\bN\/A\b/, ocultos: /ocult[oa]s? para o seu perfil/i };

function contarDinheiro(j) {
  let n = 0;
  const visita = (x) => { if (Array.isArray(x)) x.forEach(visita); else if (x && typeof x === "object") for (const [k, v] of Object.entries(x)) { if (DINHEIRO.test(k) && typeof v === "number") n++; else visita(v); } };
  visita(j); return n;
}

const nav = await chromium.launch();
process.stdout.write(["rotulo", "perfil", "rota", "bloqueado", "R$", "R$0,00", "—", ...Object.keys(FRASES), "rede_valores_monetarios", "rede_origens_monetarias", "rede_4xx", "rede_5xx", "hash_texto"].join("\t") + "\n");
async function rodarPerfil(perfil) {
  const ctx = await nav.newContext({ baseURL: BASE, viewport: { width: 1440, height: 1000 } });
  const page = await ctx.newPage();
  await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/])/, (r) => r.abort());
  await page.goto("/");
  await page.getByPlaceholder("seu@email.com").fill(`${perfil}@e2e.invalid`);
  await page.getByPlaceholder("senha").fill(env.E2E_SENHA_TESTE);
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.getByPlaceholder("senha").waitFor({ state: "detached", timeout: 60_000 });
  for (const rota of rotas) {
    let rede = { valores: 0, origens: new Set(), c4: 0, c5: 0 };
    let ultima = Date.now();
    const ouvir = async (resp) => {
      const u = resp.url();
      ultima = Date.now();
      if (!/127\.0\.0\.1:(54323|3101)\/(rest\/v1|api)\//.test(u)) return;
      if (resp.status() >= 500) rede.c5++; else if (resp.status() >= 400) rede.c4++;
      try { const n = contarDinheiro(await resp.json()); if (n > 0) { rede.valores += n; rede.origens.add(u.replace(/^.*\/(rest\/v1|api)\//, "").split("?")[0]); } } catch { /* não-JSON */ }
    };
    page.on("response", ouvir);
    await page.goto(rota);
    await page.waitForLoadState("load").catch(() => {});
    // o next dev mantém conexão aberta (HMR): espera a REDE ficar 2 s sem respostas novas (máx. 20 s)
    const t0 = Date.now(); ultima = Date.now();
    while (Date.now() - ultima < 2000 && Date.now() - t0 < 20_000) await page.waitForTimeout(250);
    const texto = (await page.locator("body").innerText()).replace(/\s+/g, " ");
    page.off("response", ouvir);
    const cont = (re) => (texto.match(re) || []).length;
    const bloqueado = /Acesso restrito|não tem permissão para acessar/i.test(texto) ? 1 : 0;
    const textoSemRelogio = texto.replace(/\d{1,2}:\d{2}(:\d{2})?/g, "hh:mm").replace(/Tempo restante[^.]*\./g, "");
    process.stdout.write([rotulo, perfil, rota, bloqueado, cont(/R\$/g), cont(/R\$\s?0,00/g), cont(/—/g), ...Object.values(FRASES).map((re) => (re.test(texto) ? 1 : 0)),
      rede.valores, [...rede.origens].sort().join(" "), rede.c4, rede.c5, crypto.createHash("sha256").update(textoSemRelogio).digest("hex").slice(0, 12)].join("\t") + "\n");
  }
  await ctx.close();
}
// perfis em paralelo (PARALELO, padrão 4): cada perfil tem seu próprio contexto/sessão
const fila = [...perfis];
await Promise.all(Array.from({ length: Number(process.env.PARALELO || 4) }, async () => { while (fila.length) await rodarPerfil(fila.shift()); }));
await nav.close();
