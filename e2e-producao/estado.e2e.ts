// Estado ANTES (988cc99) × DEPOIS (redesign) das 5 telas da Frente B, por perfil.
// -Prefixo antes: grava referencia/<tela>-<perfil>.json (só manualmente, nunca automático).
// -Prefixo depois: grava resultados/ e compara com a referência; diferença = falha (com relatório em resultados/diff-*.txt).
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, esperarCarregar, extrair, clicar, escolher, gravarJson, PASTA_REF, PASTA_RESULT, PREFIXO, type PerfilId, type EstadoTela } from "./comum";

type Coletor = (nome: string) => Promise<void>;

function psql(sql: string): string {
  return execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-q", "-At", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e_fase7prod", "-c", sql],
    { encoding: "utf8", env: { ...process.env, MSYS_NO_PATHCONV: "1" } }).trim();
}

async function linha(page: Page, n = 0) {
  await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").nth(n).click();
  await page.waitForTimeout(400);
}
async function privado(page: Page) {
  await page.getByRole("button", { name: /^(Ocultar|Mostrar) valores$/ }).first().click();
  await page.waitForTimeout(400);
}

const TELAS: Record<string, { rota: string; perfis: PerfilId[]; roteiro: (page: Page, c: Coletor, perfil: PerfilId) => Promise<void> }> = {
  produtividade: {
    rota: "/producao-real/indicadores",
    perfis: ["admin", "historico", "histprev", "operador"],
    roteiro: async (page, c) => {
      await c("inicial");
      for (const aba of ["Resumo geral", "Evolução diária", "Máquinas", "Produtos", "Operações", "Funcionários", "Pareto de paradas", "Economia"]) {
        await clicar(page, aba); await c(`aba:${aba}`);
      }
      await clicar(page, "Economia"); await linha(page, 0); await c("economia:linha1");
      await privado(page); await c("economia:privado"); await privado(page);
      await clicar(page, "Máquinas"); await linha(page, 0); await c("maquinas:linha1");
      await clicar(page, "Pareto de paradas"); if (await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").count()) { await linha(page, 0); } await c("pareto:linha1");
      await clicar(page, "Resumo geral");
      await escolher(page, "Máquina", 1); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("filtro:maquina1");
      await escolher(page, "Período", 1); await escolher(page, "Produto", 1); await clicar(page, "Limpar"); await c("filtro:limpar-form");
      await clicar(page, "Filtrar"); await esperarCarregar(page); await c("filtro:limpar-filtrar");
      await clicar(page, "Filtros"); await c("filtros:fechado");
      await page.goto("/producao-real/indicadores?dataInicial=2026-11-02&dataFinal=2026-12-01"); await abrir(page, "/producao-real/indicadores?dataInicial=2026-11-02&dataFinal=2026-12-01");
      await c("url:resumo"); await clicar(page, "Economia"); await c("url:economia");
    },
  },
  desvios: {
    rota: "/producao-real/desvios",
    perfis: ["admin", "historico", "histprev", "operador"],
    roteiro: async (page, c) => {
      await c("inicial");
      for (let i = 1; i <= 6; i++) { await escolher(page, "Tipo de desvio", i); await c(`tipo:${i}`); }
      await escolher(page, "Tipo de desvio", 0);
      for (let i = 1; i <= 3; i++) { await escolher(page, "Severidade", i); await c(`sev:${i}`); }
      await escolher(page, "Severidade", 0);
      await escolher(page, "Produto", 1); await c("produto:1"); await escolher(page, "Produto", 0);
      await escolher(page, "Máquina", 1); await c("maquina:1"); await escolher(page, "Máquina", 0);
      // A ordem de empates da fila varia entre carregamentos (pré-existente): os incidentes abertos são escolhidos por
      // chave estável (título + contexto, ordem alfabética, só chaves únicas), não pela posição.
      const chaves = async () => page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver evidências\s*$/ }).evaluateAll((bs) =>
        bs.map((b) => { const item = b.closest(".stx-queue-item")!; const ps = item.querySelectorAll(":scope > div > div > p"); return [...ps].slice(0, 2).map((p) => (p.textContent || "").replace(/\s+/g, " ").trim()).join(" | "); }));
      const todas = await chaves();
      const unicas = todas.filter((k, i) => todas.indexOf(k) === i && todas.lastIndexOf(k) === i).sort().slice(0, 3);
      const abrirPorChave = async (k: string) => { const idx = (await chaves()).indexOf(k); await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver evidências\s*$/ }).nth(idx).click(); await page.waitForTimeout(400); };
      for (let i = 0; i < unicas.length; i++) { await abrirPorChave(unicas[i]); await c(`evidencias:${i}`); await clicar(page, "Ocultar"); }
      const n = unicas.length;
      if (n) {
        await abrirPorChave(unicas[0]);
        const destinos = page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver (na|em) / });
        if (await destinos.count()) { await destinos.first().click(); await page.waitForURL((u) => !u.pathname.endsWith("/desvios"), { timeout: 60_000 }); await c("navegou"); }
      }
    },
  },
  paradas: {
    rota: "/producao-real/paradas",
    perfis: ["admin", "historico", "histprev", "operador"],
    roteiro: async (page, c) => {
      await c("inicial");
      for (const aba of ["Resumo", "Pareto", "Evolução e tendência", "Recorrência", "Por máquina/operação/produto", "Sem produção", "Detalhado"]) {
        await clicar(page, aba); await c(`aba:${aba}`);
      }
      await clicar(page, "Pareto");
      for (const m of ["Quantidade", "Custo do tempo ocioso", "Capacidade perdida", "Minutos"]) { await clicar(page, m); await c(`pareto:${m}`); }
      if (await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").count()) { await linha(page, 0); await c("pareto:linha1"); }
      await clicar(page, "Por máquina/operação/produto");
      for (const d of ["Operação", "Produto", "Máquina"]) { await clicar(page, d); await c(`recurso:${d}`); }
      await clicar(page, "Detalhado");
      const k = await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").count();
      for (let i = 0; i < Math.min(k, 4); i++) { await linha(page, i); }
      await c("detalhado:cliques");
      await privado(page); await c("detalhado:privado"); await privado(page);
      await escolher(page, "Origem da parada", 1); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("origem:1");
      await escolher(page, "Origem da parada", 2); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("origem:2");
      await clicar(page, "Limpar"); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("limpar");
      await clicar(page, "Resumo"); await c("limpar:resumo");
      await page.goto("/producao-real/paradas?dataInicial=2026-09-01&dataFinal=2026-12-01"); await abrir(page, "/producao-real/paradas?dataInicial=2026-09-01&dataFinal=2026-12-01");
      await c("url:resumo"); await clicar(page, "Detalhado"); await c("url:detalhado");
    },
  },
  validacao: {
    rota: "/producao-real/validacao-previsao",
    perfis: ["admin", "historico", "histprev", "operador"],
    roteiro: async (page, c) => {
      await c("inicial");
      await clicar(page, "Recursos e evidências"); await c("aba:recursos");
      await clicar(page, "Produtos programados"); await c("aba:produtos");
      const n = await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver detalhe\s*$/ }).count();
      for (let i = 0; i < n; i++) { await clicar(page, "Ver detalhe", 0); await c(`detalhe:${i}`); await clicar(page, "Ocultar"); }
    },
  },
  funcionarios: {
    rota: "/producao-real/funcionarios",
    perfis: ["admin", "historico", "histprev", "operador"],
    roteiro: async (page, c) => {
      await c("inicial");
      for (const aba of ["Destaques positivos", "Lista de funcionários", "Merecem atenção"]) { await clicar(page, aba); await c(`aba:${aba}`); }
      const nAt = await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver análise/ }).count();
      if (nAt) { await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver análise/ }).first().click(); await page.waitForTimeout(400); await c("atencao:detalhe"); await clicar(page, "Fechar"); }
      await clicar(page, "Lista de funcionários");
      const k = await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").count();
      for (let i = 0; i < Math.min(k, 3); i++) { await linha(page, i); await c(`lista:detalhe${i}`); await clicar(page, "Fechar"); await clicar(page, "Lista de funcionários"); }
      const maq = psql("select maquina_id from apontamentos_producao where data >= '2026-11-20' group by 1 order by count(*) desc, 1 limit 1");
      const rota = `/producao-real/funcionarios?maquinaId=${maq}`;
      await page.goto(rota); await abrir(page, rota); await c("url:maquina");
      await clicar(page, "Lista de funcionários"); await c("url:lista");
    },
  },
};

function comparar(ref: Record<string, EstadoTela>, atual: Record<string, EstadoTela>): string[] {
  const dif: string[] = [];
  const chaves = new Set([...Object.keys(ref), ...Object.keys(atual)]);
  for (const k of chaves) {
    const a = ref[k], b = atual[k];
    if (!a || !b) { dif.push(`${k}: ${!a ? "não existe no ANTES" : "não existe no DEPOIS"}`); continue; }
    for (const campo of ["textos", "botoes", "selects", "temRS00", "qtdRS", "url"] as const) {
      const ja = JSON.stringify(a[campo]), jb = JSON.stringify(b[campo]);
      if (ja === jb) continue;
      if (campo === "textos") {
        const ta = a.textos, tb = b.textos;
        let i = 0; while (i < ta.length && i < tb.length && ta[i] === tb[i]) i++;
        dif.push(`${k}.textos: diverge no índice ${i}\n   ANTES : ${JSON.stringify(ta.slice(i, i + 4))}\n   DEPOIS: ${JSON.stringify(tb.slice(i, i + 4))}\n   (antes ${ta.length} / depois ${tb.length})`);
      } else dif.push(`${k}.${campo}:\n   ANTES : ${ja.slice(0, 600)}\n   DEPOIS: ${jb.slice(0, 600)}`);
    }
  }
  return dif;
}

for (const [tela, def] of Object.entries(TELAS)) {
  for (const perfil of def.perfis) {
    test(`${tela} — ${perfil}`, async ({ browser }) => {
      const { ctx, page, externos } = await novaPagina(browser, perfil);
      const estados: Record<string, EstadoTela> = {};
      const coletar: Coletor = async (nome) => { estados[nome] = await extrair(page); if (process.env.E2E_VERBOSO) console.log(`  ${tela}/${perfil}: ${nome}`); };
      await abrir(page, def.rota);
      const negado = await page.getByText("Acesso restrito").count();
      if (negado) await coletar("acesso-negado");
      else await def.roteiro(page, coletar, perfil);
      await ctx.close();
      expect(externos, "requisições externas").toEqual([]);
      const arq = `${tela}-${perfil}.json`;
      if (PREFIXO === "antes") { gravarJson(path.join(PASTA_REF, process.env.E2E_RODADA || "r1", arq), estados); return; }
      gravarJson(path.join(PASTA_RESULT, arq), estados);
      // Várias rodadas do ANTES (mesmo código 988cc99): a ordem de empates em Desvios/Economia varia entre rodadas
      // (pré-existente). Cada estado do DEPOIS precisa ser IGUAL a pelo menos uma rodada do ANTES; senão, a diferença
      // é reportada contra a 1ª rodada.
      const rodadas = fs.readdirSync(PASTA_REF).filter((d) => /^r\d+$/.test(d)).sort()
        .map((d) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, d, arq), "utf8")) as Record<string, EstadoTela>);
      const ref: Record<string, EstadoTela> = { ...rodadas[0] };
      const variantes: string[] = [];
      for (const k of Object.keys(estados)) {
        const iguais = rodadas.filter((r) => r[k] && comparar({ [k]: r[k] }, { [k]: estados[k] }).length === 0);
        if (iguais.length) ref[k] = iguais[0][k];
        if (iguais.length && iguais.length < rodadas.length) variantes.push(k);
      }
      if (variantes.length) fs.writeFileSync(path.join(PASTA_RESULT, `variantes-${tela}-${perfil}.txt`), variantes.join("\n"), "utf8");
      // Estados sem rodada idêntica: classificação explícita (nunca aceita silenciosamente):
      //  - ORDEM: mesmos textos (multiconjunto), botões/selects/URL/R$ iguais — só a ordem de empates mudou;
      //  - VALOR-INSTÁVEL: cada posição divergente tem, naquela mesma posição, o valor de alguma rodada do ANTES.
      const classes: string[] = [];
      for (const k of Object.keys(estados)) {
        if (comparar({ [k]: ref[k] }, { [k]: estados[k] }).length === 0) continue;
        const d = estados[k];
        const resto = (e: EstadoTela) => JSON.stringify([[...e.botoes].map((b) => JSON.stringify(b)).sort(), e.selects, e.temRS00, e.qtdRS, e.url]);
        const multiset = rodadas.some((r) => r[k] && resto(r[k]) === resto(d) && JSON.stringify([...r[k].textos].sort()) === JSON.stringify([...d.textos].sort()));
        // Valor instável: o valor precisa ter aparecido NESSA posição no ANTES — nas rodadas deste perfil ou de outro perfil
        // da mesma tela com o mesmo número de textos (mesma visibilidade de preço). Ex.: receita/peça de produto sem produção.
        const pool = fs.readdirSync(PASTA_REF).filter((dd) => /^r\d+$/.test(dd)).flatMap((dd) => fs.readdirSync(path.join(PASTA_REF, dd))
          .filter((f) => f.startsWith(`${tela}-`)).map((f) => (JSON.parse(fs.readFileSync(path.join(PASTA_REF, dd, f), "utf8")) as Record<string, EstadoTela>)[k]))
          .filter((e): e is EstadoTela => !!e && e.textos.length === d.textos.length);
        const posicional = rodadas.some((r) => r[k] && r[k].textos.length === d.textos.length && resto(r[k]) === resto(d)) &&
          d.textos.every((t, i) => pool.some((e) => e.textos[i] === t));
        if (multiset) { classes.push(`${k}: ORDEM (mesmos textos, ordem de empate diferente)`); ref[k] = d; }
        else if (posicional) { classes.push(`${k}: VALOR-INSTÁVEL (cada valor já apareceu nessa posição em alguma rodada do ANTES)`); ref[k] = d; }
      }
      if (classes.length) fs.writeFileSync(path.join(PASTA_RESULT, `classificados-${tela}-${perfil}.txt`), classes.join("\n"), "utf8");
      const dif = comparar(ref, estados);
      fs.writeFileSync(path.join(PASTA_RESULT, `diff-${tela}-${perfil}.txt`), dif.join("\n") || (classes.length ? "IDÊNTICO (com estados classificados)" : "IDÊNTICO"), "utf8");
      expect(dif, `diferenças ${tela}/${perfil}`).toEqual([]);
    });
  }
}
