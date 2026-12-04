// Fase 8 / Frente B — Produtividade (/producao-real/indicadores): estado ANTES (rc1 5e6656e) × DEPOIS (reorganização).
// -Prefixo antes: grava referencia/<rodada>/produtividade-<perfil>.json e rede-<perfil>.json (manual, nunca automático).
// -Prefixo depois: grava resultados/ e compara com a referência; diferença = falha (relatório em resultados/diff-*.txt).
//
// Regras de comparação (nada é aceito em silêncio; tudo que não é IDÊNTICO fica listado em resultados/classificados-*.txt):
//  1. IDÊNTICO a alguma rodada do ANTES (textos na ordem, botões, selects, R$, URL) — esperado para todas as abas exceto o Resumo geral.
//  2. REORGANIZADO (só estados com o Resumo geral visível): a ordem dos blocos mudou por design. Exige, contra uma rodada:
//     a) multiconjunto de textos do DEPOIS = multiconjunto do ANTES + exatamente os textos NOVOS fixos de apresentação (NOVOS_TEXTOS);
//     b) cada rótulo de indicador (ROTULOS) é seguido pelo MESMO texto de valor no ANTES e no DEPOIS (rótulo↔valor preservado);
//     c) botões = ANTES + atalhos novos (NOVOS_BOTOES), mesmo estado desabilitado/ativo; selects, R$ 0,00, contagem de R$ e URL iguais.
//  3. ORDEM / VALOR-INSTÁVEL: mesmas regras da Fase 7 para empates não determinísticos pré-existentes.
// Rede: lista ordenada de chamadas REST/RPC (método + caminho + parâmetros + corpo) do roteiro inteiro, por perfil, igual a alguma rodada.
import fs from "node:fs";
import path from "node:path";
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, esperarCarregar, extrair, clicar, escolher, gravarJson, PASTA_REF, PASTA_RESULT, PREFIXO, type PerfilId, type EstadoTela } from "./comum";

type Coletor = (nome: string) => Promise<void>;

/** Textos fixos acrescentados pela reorganização (títulos de grupo, atalhos, explicação de N/A). Nenhum é número/dado. */
export const NOVOS_TEXTOS: string[] = [
  "Eficiência",
  "Perdas operacionais",
  "Base de cálculo",
  "Onde olhar a seguir",
  "Os indicadores acima somam toda a fábrica no filtro. Para ver quais recursos puxam o resultado, abra o detalhamento:",
];
/** Atalhos novos (só trocam a aba, como clicar na aba correspondente). */
export const NOVOS_BOTOES: string[] = ["Detalhar por máquina", "Detalhar por produto", "Ver motivos de parada"];
/** Rótulos cujo valor seguinte precisa ser o mesmo antes e depois. */
const ROTULOS = [
  "Refugo", "Qualidade", "Performance", "Disponibilidade (períodos apontados)", "OEE", "Minutos de parada", "Quantidade de paradas",
  "Capacidade perdida (peças)", "Períodos produtivos", "\"Sem produção\" (registro explícito)",
];
const ehResumo = (e: EstadoTela) => e.textos.includes("Produção processada (volume operacional)");

async function linha(page: Page, n = 0) {
  await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").nth(n).click();
  await page.waitForTimeout(400);
}
async function privado(page: Page) {
  await page.getByRole("button", { name: /^(Ocultar|Mostrar) valores$/ }).first().click();
  await page.waitForTimeout(400);
}

async function roteiro(page: Page, c: Coletor) {
  await c("inicial");
  for (const aba of ["Resumo geral", "Evolução diária", "Máquinas", "Produtos", "Operações", "Funcionários", "Pareto de paradas", "Economia"]) {
    await clicar(page, aba); await c(`aba:${aba}`);
  }
  await clicar(page, "Economia"); await linha(page, 0); await c("economia:linha1");
  await privado(page); await c("economia:privado"); await privado(page);
  await clicar(page, "Máquinas"); await linha(page, 0); await c("maquinas:linha1");
  await clicar(page, "Produtos"); await linha(page, 0); await c("produtos:linha1");
  await clicar(page, "Operações"); await linha(page, 0); await c("operacoes:linha1");
  await clicar(page, "Funcionários"); await linha(page, 0); await c("funcionarios:linha1");
  await clicar(page, "Pareto de paradas"); if (await page.locator(".stx-content-wrapper .stx-ind-tabela-linha").count()) { await linha(page, 0); } await c("pareto:linha1");
  await clicar(page, "Resumo geral");
  await privado(page); await c("resumo:privado"); await privado(page);
  await escolher(page, "Máquina", 1); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("filtro:maquina1");
  await escolher(page, "Produto", 1); await clicar(page, "Filtrar"); await esperarCarregar(page); await c("filtro:maquina1-produto1");
  await escolher(page, "Período", 1); await escolher(page, "Produto", 1); await clicar(page, "Limpar"); await c("filtro:limpar-form");
  await clicar(page, "Filtrar"); await esperarCarregar(page); await c("filtro:limpar-filtrar");
  await clicar(page, "Filtros"); await c("filtros:fechado");
  await clicar(page, "Filtros"); await c("filtros:aberto");
  // período sem apontamento nenhum (estado vazio / N/A)
  const vazio = "/producao-real/indicadores?dataInicial=2025-01-01&dataFinal=2025-01-02";
  await page.goto(vazio); await abrir(page, vazio); await c("url:vazio-resumo"); await clicar(page, "Máquinas"); await c("url:vazio-maquinas");
  const longo = "/producao-real/indicadores?dataInicial=2026-11-02&dataFinal=2026-12-01";
  await page.goto(longo); await abrir(page, longo);
  await c("url:resumo"); await clicar(page, "Economia"); await c("url:economia"); await clicar(page, "Evolução diária"); await c("url:diario");
}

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

const ordenado = (xs: string[]) => [...xs].sort();
/** Regra 2 (REORGANIZADO). Devolve a lista de problemas (vazia = aprovado). */
function reorganizado(a: EstadoTela, d: EstadoTela): string[] {
  const p: string[] = [];
  const esperado = ordenado([...a.textos, ...NOVOS_TEXTOS, ...NOVOS_BOTOES]); // o texto dos atalhos também é texto do conteúdo
  // N/A ganha explicação quando aparece: cada "N/A" de indicador do resumo pode vir acompanhado da frase fixa abaixo.
  const extras = d.textos.filter((t) => t === MOTIVO_NA).length;
  const esperadoComNA = ordenado([...esperado, ...Array(extras).fill(MOTIVO_NA)]);
  if (JSON.stringify(ordenado(d.textos)) !== JSON.stringify(esperadoComNA)) {
    const ma = new Map<string, number>(); esperadoComNA.forEach((t) => ma.set(t, (ma.get(t) || 0) + 1));
    const md = new Map<string, number>(); d.textos.forEach((t) => md.set(t, (md.get(t) || 0) + 1));
    const sobra = [...md].filter(([t, n]) => n > (ma.get(t) || 0)).map(([t, n]) => `+${n - (ma.get(t) || 0)}× ${JSON.stringify(t)}`);
    const falta = [...ma].filter(([t, n]) => n > (md.get(t) || 0)).map(([t, n]) => `-${n - (md.get(t) || 0)}× ${JSON.stringify(t)}`);
    p.push(`textos (multiconjunto): ${[...falta, ...sobra].slice(0, 12).join(" | ")}`);
  }
  for (const r of ROTULOS) {
    const va = a.textos[a.textos.indexOf(r) + 1], vd = d.textos[d.textos.indexOf(r) + 1];
    if (a.textos.includes(r) !== d.textos.includes(r) || va !== vd) p.push(`rótulo ${r}: ANTES ${JSON.stringify(va)} × DEPOIS ${JSON.stringify(vd)}`);
  }
  const bA = ordenado(a.botoes.map((b) => JSON.stringify(b)));
  const bD = ordenado(d.botoes.filter((b) => !NOVOS_BOTOES.includes(b.texto)).map((b) => JSON.stringify(b)));
  if (JSON.stringify(bA) !== JSON.stringify(bD)) p.push(`botões: ANTES ${bA.length} × DEPOIS ${bD.length} (sem atalhos)`);
  const atalhos = d.botoes.filter((b) => NOVOS_BOTOES.includes(b.texto)).map((b) => b.texto);
  if (JSON.stringify(ordenado(atalhos)) !== JSON.stringify(ordenado(NOVOS_BOTOES))) p.push(`atalhos: ${JSON.stringify(atalhos)}`);
  for (const campo of ["selects", "temRS00", "qtdRS", "url"] as const) if (JSON.stringify(a[campo]) !== JSON.stringify(d[campo])) p.push(`${campo} diferente`);
  return p;
}
export const MOTIVO_NA = "Sem base no período/filtro para calcular.";

const PERFIS_TESTE: PerfilId[] = ["admin", "historico", "histprev", "operador"];
for (const perfil of PERFIS_TESTE) {
  test(`produtividade — ${perfil}`, async ({ browser }) => {
    const { ctx, page, externos, rede } = await novaPagina(browser, perfil);
    const estados: Record<string, EstadoTela> = {};
    const coletar: Coletor = async (nome) => { estados[nome] = await extrair(page); if (process.env.E2E_VERBOSO) console.log(`  ${perfil}: ${nome}`); };
    await abrir(page, "/producao-real/indicadores");
    if (await page.getByText("Acesso restrito").count()) await coletar("acesso-negado");
    else await roteiro(page, coletar);
    await page.waitForTimeout(500);
    await ctx.close();
    expect(externos, "requisições externas").toEqual([]);
    const redeOrd = ordenado(rede);
    const arq = `produtividade-${perfil}.json`, arqRede = `rede-${perfil}.json`;
    if (PREFIXO === "antes") {
      const pasta = path.join(PASTA_REF, process.env.E2E_RODADA || "r1");
      gravarJson(path.join(pasta, arq), estados); gravarJson(path.join(pasta, arqRede), redeOrd); return;
    }
    gravarJson(path.join(PASTA_RESULT, arq), estados); gravarJson(path.join(PASTA_RESULT, arqRede), redeOrd);
    const pastas = fs.readdirSync(PASTA_REF).filter((d) => /^r\d+$/.test(d)).sort();
    const rodadas = pastas.map((d) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, d, arq), "utf8")) as Record<string, EstadoTela>);
    const redes = pastas.map((d) => JSON.parse(fs.readFileSync(path.join(PASTA_REF, d, arqRede), "utf8")) as string[]);
    const classes: string[] = [];
    const dif: string[] = [];
    // rede
    if (!redes.some((r) => JSON.stringify(r) === JSON.stringify(redeOrd))) {
      const r0 = redes[0];
      dif.push(`rede: ${redeOrd.length} chamadas × ANTES ${r0.length}; só DEPOIS: ${JSON.stringify(redeOrd.filter((x) => !r0.includes(x)).slice(0, 5))}; só ANTES: ${JSON.stringify(r0.filter((x) => !redeOrd.includes(x)).slice(0, 5))}`);
    } else classes.push(`rede: IDÊNTICA (${redeOrd.length} chamadas)`);
    for (const k of new Set([...Object.keys(estados), ...Object.keys(rodadas[0])])) {
      const d = estados[k];
      if (!d || rodadas.some((r) => !r[k])) { dif.push(`${k}: estado ausente (${!d ? "DEPOIS" : "ANTES"})`); continue; }
      if (rodadas.some((r) => comparar({ [k]: r[k] }, { [k]: d }).length === 0)) { classes.push(`${k}: IDÊNTICO`); continue; }
      if (ehResumo(d)) {
        const tentativas = rodadas.map((r) => reorganizado(r[k], d));
        if (tentativas.some((t) => t.length === 0)) { classes.push(`${k}: REORGANIZADO (mesmos textos/valores e rótulo↔valor; + ${NOVOS_TEXTOS.length} títulos fixos e ${NOVOS_BOTOES.length} atalhos)`); continue; }
        dif.push(`${k}: REORGANIZADO reprovado:\n   ${tentativas[0].join("\n   ")}`); continue;
      }
      const resto = (e: EstadoTela) => JSON.stringify([[...e.botoes].map((b) => JSON.stringify(b)).sort(), e.selects, e.temRS00, e.qtdRS, e.url]);
      const multiset = rodadas.some((r) => resto(r[k]) === resto(d) && JSON.stringify(ordenado(r[k].textos)) === JSON.stringify(ordenado(d.textos)));
      const posicional = rodadas.some((r) => r[k].textos.length === d.textos.length && resto(r[k]) === resto(d)) &&
        d.textos.every((t, i) => rodadas.some((r) => r[k].textos[i] === t));
      if (multiset) classes.push(`${k}: ORDEM (mesmos textos, ordem de empate diferente)`);
      else if (posicional) classes.push(`${k}: VALOR-INSTÁVEL (cada valor já apareceu nessa posição em alguma rodada do ANTES)`);
      else dif.push(...comparar({ [k]: rodadas[0][k] }, { [k]: d }));
    }
    fs.writeFileSync(path.join(PASTA_RESULT, `classificados-produtividade-${perfil}.txt`), classes.join("\n"), "utf8");
    fs.writeFileSync(path.join(PASTA_RESULT, `diff-produtividade-${perfil}.txt`), dif.join("\n") || "SEM DIFERENÇAS", "utf8");
    expect(dif, `diferenças produtividade/${perfil}`).toEqual([]);
  });
}
