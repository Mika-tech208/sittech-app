// Fase 8 / Frente C — Desvios e Validação da previsão: ANTES (rc1 5e6656e) × DEPOIS (redesign) pelo CONTEÚDO DE DADOS.
// O redesign muda a marcação e alguns rótulos (hierarquia, menos repetição, pt-BR), então o texto bruto não serve
// de régua. Cada estado é convertido numa estrutura canônica (desvios, ordem, severidade, comparação, evidências,
// impactos, fatores, confiança, ações; itens/estados/leituras da Validação), com UM parser por marcação:
//  - ANTES: classes stx-* antigas + padrões de texto;
//  - DEPOIS: atributos data-campo da marcação nova.
// Normalização simétrica e mínima: espaços; separador decimal ("96,8%" = "96.8%", "31,6 h" = "31.6h");
// "N/A" / "indisponível" / "—" = "∅" SÓ nos campos de leitura.
// Também compara: payloads de rede (método, URL, corpo, status e hash da resposta) e frases de incerteza.
// -Prefixo antes: grava referencia/<rodada>/; depois: compara com TODAS as rodadas.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import type { Page } from "@playwright/test";
import { test, expect, novaPagina, abrir, esperarCarregar, escolher, gravarJson, PASTA_REF, PASTA_RESULT, PREFIXO, type PerfilId } from "./comum";

type Estado = Record<string, unknown>;

const FRASES_INCERTEZA = [
  "não prova causa", "nunca causa confirmada", "hipóteses para investigação", "nunca faturamento perdido",
  "Estimativa (nunca gargalo/causa confirmada)", "nunca gargalo confirmado", "Possível restrição", "possível", "vale investigar",
  "coincidiu com", "sinal de conferência", "se o comportamento recente se mantiver", "Limitação conhecida", "não é tratado automaticamente como perda evitável",
];

/** Lê o estado canônico da tela atual (os dois parsers rodam no navegador). */
async function canonico(page: Page, tela: "desvios" | "validacao"): Promise<Estado> {
  return page.locator(".stx-content-wrapper").first().evaluate((raiz, args) => {
    const [tela, frases] = args as [string, string[]];
    const norm = (s: string | null | undefined) => (s ?? "").replace(/\s+/g, " ").trim();
    const num = (s: string) => norm(s).replace(/(\d),(\d)/g, "$1.$2").replace(/(\d)\s+h\b/g, "$1h");
    const leitura = (s: string) => { const t = num(s); return t === "N/A" || t === "—" || /^indispon[ií]vel$/i.test(t) ? "∅" : t; };
    const txt = (el: Element | null) => norm(el ? (el.cloneNode(true) as Element).textContent : "");
    const semOcultos = (el: Element) => { const c = el.cloneNode(true) as Element; c.querySelectorAll("[aria-hidden=\"true\"], .px-sr-only").forEach((x) => x.remove()); return norm(c.textContent); };
    const novo = !!raiz.querySelector("[data-campo]");
    // DEPOIS: célula com o componente de indisponível ("—" + motivo) = ∅, como "N/A"/"indisponível" no ANTES.
    const lv = (el: Element | null) => el && el.querySelector("[data-valor-indisponivel]") && !norm(el.textContent).replace(/—|Indisponível:.*$/g, "").trim() ? "∅" : leitura(txt(el));
    const tudo = semOcultos(raiz);
    const incerteza = frases.filter((f) => tudo.includes(f));
    const botoes = [...raiz.querySelectorAll("button")].filter((b) => !b.closest(".pxn-trilha-raiz, .stx-topbar, [class*=topbar]") && b.closest("[data-ui=\"precision\"]"))
      .map((b) => semOcultos(b)).filter(Boolean);
    const selects = [...raiz.querySelectorAll("select")].map((s) => ({ valor: (s as HTMLSelectElement).value ? norm((s as HTMLSelectElement).selectedOptions[0]?.textContent) : "", opcoes: [...(s as HTMLSelectElement).options].map((o) => norm(o.textContent)) }));
    const acesso = /Acesso restrito/.test(tudo);
    const base = { acesso, botoes, selects, incerteza, url: location.pathname + location.search };
    if (acesso) return { ...base, acessoTexto: tudo.slice(0, 400) };

    if (tela === "desvios") {
      // ---------- resumo ----------
      let resumo: Record<string, string> = {};
      if (novo) {
        raiz.querySelectorAll("[data-campo=\"resumo-sev\"]").forEach((m) => { resumo[m.getAttribute("data-sev") || ""] = num(txt(m.querySelector("[data-campo=\"resumo-n\"]"))); });
      } else {
        raiz.querySelectorAll(".stx-capacidade-reais-grid > div").forEach((d) => { const b = d.querySelector(".stx-performance-badge"); const k = b?.classList.contains("critico") ? "critico" : b?.classList.contains("atencao") ? "atencao" : "informativo"; resumo[k] = num(txt(d.querySelector(".stx-capacidade-reais-valor"))); });
      }
      if (!Object.keys(resumo).length) resumo = {};
      // ---------- fila ----------
      const itensEl = novo ? [...raiz.querySelectorAll("[data-desvio-item]")] : [...raiz.querySelectorAll(".stx-section > div > .stx-queue-item")];
      const SEV: Record<string, string> = { "Crítico": "critico", "Atenção": "atencao", "Informativo": "informativo" };
      const fila = itensEl.map((it) => {
        if (novo) {
          const efe = txt(it.querySelector("[data-campo=\"efeitos\"]"));
          return {
            sev: it.getAttribute("data-sev"), titulo: num(txt(it.querySelector("[data-campo=\"titulo\"]"))), contexto: txt(it.querySelector("[data-campo=\"contexto\"]")),
            janela: txt(it.querySelector("[data-campo=\"janela\"]")), efeitos: efe ? Number(efe.match(/\d+/)![0]) : 0,
            fatores: it.querySelector("[data-campo=\"fatores\"]") ? txt(it.querySelector("[data-campo=\"fatores\"]")) : null,
            selo: semOcultos(it.querySelector("[data-campo=\"sev\"]")!),
          };
        }
        const cab = it.querySelector(":scope > div > div")!;
        const subs = [...cab.querySelectorAll(":scope > p.stx-panel-sub")].map(txt);
        const partes = subs[0].split(" · ");
        const efe = partes.length > 2 ? Number(partes[2].match(/\d+/)![0]) : 0;
        const selo = txt(cab.querySelector(".stx-performance-badge"));
        return {
          sev: SEV[selo], titulo: num(txt(cab.querySelector("p.stx-panel-title"))), contexto: partes[0], janela: partes[1], efeitos: efe,
          fatores: subs[1] ? subs[1].replace(/^Possíveis fatores:\s*/, "") : null, selo,
        };
      });
      // ---------- detalhe aberto ----------
      const abertos = itensEl.filter((it) => novo ? !!it.querySelector("[data-campo=\"detalhe\"]") : [...it.querySelectorAll("button")].some((b) => txt(b) === "Ocultar"));
      const detalhes = abertos.map((it, idxAb) => {
        const tituloItem = fila[itensEl.indexOf(it)].titulo;
        type D = { titulo: string; janela: string; valores: string; magnitude: string; justificativa: string; evid: string[]; imp: string[]; fat: string[]; confianca: string };
        let nota: string | null = null; let desvios: D[] = [];
        if (novo) {
          const det = it.querySelector("[data-campo=\"detalhe\"]")!;
          nota = det.querySelector("[data-campo=\"nota\"]") ? txt(det.querySelector("[data-campo=\"nota\"]")) : null;
          const blocos = [...det.querySelectorAll("[data-desvio-bloco]")];
          let janelaPrincipal = "";
          desvios = blocos.map((b, i) => {
            const t = b.querySelector("[data-campo=\"bloco-titulo\"]");
            const jan = b.querySelector("[data-campo=\"bloco-janela\"]") ? txt(b.querySelector("[data-campo=\"bloco-janela\"]")) : "";
            if (i === 0) janelaPrincipal = jan;
            return {
              titulo: i === 0 ? num(t ? txt(t) : tituloItem) : num(txt(t)),
              janela: jan || janelaPrincipal,
              valores: num(txt(b.querySelector("[data-campo=\"valores\"]"))), magnitude: num(txt(b.querySelector("[data-campo=\"magnitude\"]"))),
              justificativa: num(txt(b.querySelector("[data-campo=\"justificativa\"]"))),
              evid: [...b.querySelectorAll("[data-campo=\"evid\"]")].map((x) => num(txt(x))), imp: [...b.querySelectorAll("[data-campo=\"imp\"]")].map((x) => num(txt(x))),
              fat: [...b.querySelectorAll("[data-campo=\"fat\"]")].map((x) => num(txt(x))), confianca: txt(b.querySelector("[data-campo=\"confianca\"]")),
            };
          });
        } else {
          const det = it.querySelector(":scope > div:nth-of-type(2)")!;
          const pn = det.querySelector(":scope > p.stx-panel-sub");
          nota = pn && txt(pn).startsWith("Incidente principal:") ? txt(pn) : null;
          desvios = [...det.querySelectorAll(":scope > .stx-queue-item")].map((b) => {
            const ps = [...b.querySelectorAll(":scope > p")];
            const secao = (rot: string) => { const p = ps.find((x) => txt(x.querySelector("strong")) === rot); if (!p) return []; const ul = p.nextElementSibling; return ul && ul.tagName === "UL" ? [...ul.querySelectorAll("li")].map((x) => num(txt(x))) : []; };
            const comp = txt(ps.find((x) => txt(x).startsWith("Comparação"))!);
            return {
              titulo: num(txt(b.querySelector(".stx-panel-title"))), janela: comp.replace(/^Comparação \((.*)\)$/, "$1"),
              valores: num(txt(b.querySelector(".stx-capacidade-reais-valor"))), magnitude: num(txt(ps.find((x) => txt(x).startsWith("Magnitude:"))!)),
              justificativa: num(txt(ps[ps.findIndex((x) => txt(x).startsWith("Magnitude:")) + 1])),
              evid: secao("Evidências relacionadas"), imp: secao("Impactos"), fat: secao("Possíveis fatores"),
              confianca: txt(ps.find((x) => txt(x).startsWith("Confiança:"))!).replace(/^Confiança:\s*/, ""),
            };
          });
        }
        const acoes = [...it.querySelectorAll("button")].map(txt).filter((t) => /^Ver (na|em) /.test(t));
        return { idxAb, item: tituloItem, nota, desvios, acoes };
      });
      const vazio = novo ? [...raiz.querySelectorAll("[data-campo=\"vazio\"] p")].map(txt).join(" ") : txt(raiz.querySelector(".stx-section .stx-empty"));
      const carregando = /Carregando…/.test(tudo);
      const erro = novo ? txt(raiz.querySelector("[data-campo=\"erro\"]")) : txt(raiz.querySelector(".stx-save-error"));
      return { ...base, resumo, fila, detalhes, vazio: vazio.replace(/\s*[—.]\s*/g, " ").trim().toLowerCase(), carregando, erro };
    }

    // ---------------- Validação da previsão ----------------
    const ROT: Record<string, string> = { "Concluído": "concluido", "No ritmo": "no_ritmo", "Atenção": "atencao", "Inviável teoricamente": "inviavel_teoricamente", "Sem estimativa": "sem_estimativa", "Indicador indisponível": "indisponivel_rotas" };
    const MSG = "INDICADOR TEMPORARIAMENTE INDISPONÍVEL PARA PRODUTO COM ROTAS ALTERNATIVAS.";
    let tempo = ""; const contagens: Record<string, string> = {};
    if (novo) {
      tempo = num(txt(raiz.querySelector("[data-campo=\"tempo-semana\"]")));
      raiz.querySelectorAll("[data-campo=\"estado-n\"]").forEach((m) => { contagens[m.getAttribute("data-estado") || ""] = num(txt(m.querySelector("[data-campo=\"n\"]"))); });
    } else {
      const sec = [...raiz.querySelectorAll(".stx-section")].find((s) => txt(s.querySelector(".stx-panel-title")) === "Resumo da semana");
      if (sec) {
        tempo = num((txt(sec.querySelector(".stx-panel-sub")).match(/Tempo restante desta semana: ([\d.,]+h)/) || ["", ""])[1]);
        sec.querySelectorAll(".stx-capacidade-reais-grid > div").forEach((d) => { contagens[ROT[txt(d.querySelector(".stx-performance-badge"))]] = num(txt(d.querySelector(".stx-capacidade-reais-valor"))); });
      }
    }
    const itensEl = novo ? [...raiz.querySelectorAll("[data-vp-item]")] : [...raiz.querySelectorAll(".stx-ind-tabs + div > div > .stx-queue-item")];
    const itens = itensEl.map((it) => {
      if (novo) {
        const c = (k: string) => lv(it.querySelector(`[data-campo="${k}"] [data-campo="v"]`));
        const det = it.querySelector("[data-campo=\"detalhe\"]");
        return {
          estado: it.getAttribute("data-estado"), selo: semOcultos(it.querySelector("[data-campo=\"estado\"]")!), produto: txt(it.querySelector("[data-campo=\"produto\"]")),
          previsto: c("previsto"), acabado: c("acabado"), falta: c("falta"), teorica: c("teorica"), provavel: c("provavel"),
          rotas: it.getAttribute("data-rotas") === "1",
          detalhe: det ? {
            realizado: lv(det.querySelector("[data-campo=\"realizado\"] [data-campo=\"v\"]")), divergencia: lv(det.querySelector("[data-campo=\"divergencia\"] [data-campo=\"v\"]")),
            tempo: lv(det.querySelector("[data-campo=\"tempo\"] [data-campo=\"v\"]")),
            restricao: det.querySelector("[data-campo=\"restricao\"]") ? lv(det.querySelector("[data-campo=\"restricao\"] [data-campo=\"v\"]")) : null,
            projecao: num(txt(det.querySelector("[data-campo=\"projecao\"]"))).includes(MSG) ? "rotas" : num(txt(det.querySelector("[data-campo=\"projecao-txt\"]"))),
            deficit: det.querySelector("[data-campo=\"deficit\"]") ? num(txt(det.querySelector("[data-campo=\"deficit\"]"))) : null,
            wip: !!det.querySelector("[data-campo=\"wip\"]"),
            fatores: [...det.querySelectorAll("[data-campo=\"fator\"]")].map((x) => num(txt(x))), restricoes: [...det.querySelectorAll("[data-campo=\"restr\"]")].map((x) => num(txt(x))),
            acoes: [...det.querySelectorAll("button")].map(txt),
          } : null,
        };
      }
      const cab = it.querySelector(":scope > div > div")!;
      const subs = [...cab.querySelectorAll(":scope > p.stx-panel-sub")].map(txt);
      const m = subs[0].match(/^Previsto (.+) · Acabado (.+) · Falta (.+)$/)!;
      const rotas = !!cab.querySelector("[data-indicador-indisponivel]");
      const cap = !rotas && subs[1] ? subs[1].match(/^Capacidade teórica restante (.+) · provável (.+)$/) : null;
      const det = it.querySelector(":scope > div:nth-of-type(2)");
      let detalhe: unknown = null;
      if (det) {
        const ps = [...det.querySelectorAll(":scope > p")];
        const por = (ini: string) => ps.find((x) => txt(x).startsWith(ini));
        const pj = ps.find((x) => /^Projeção estimada|^Projeção indisponível/.test(txt(x)));
        const projRotas = [...det.querySelectorAll(":scope > [data-indicador-indisponivel]")].some((x) => txt(x).startsWith("Projeção:"));
        const lista = (rot: string) => { const p = ps.find((x) => txt(x.querySelector("strong")) === rot); const ul = p?.nextElementSibling; return ul && ul.tagName === "UL" ? [...ul.querySelectorAll("li")].map((x) => num(txt(x))) : []; };
        const pr = por("Restrição teórica");
        const pd = por("Déficit estimado:");
        detalhe = {
          realizado: leitura(txt(por("Realizado oficial")!).replace(/^.*: /, "")),
          divergencia: leitura((txt(por("Divergência")!).match(/realizado oficial\): (.+?) — sinal/) || ["", ""])[1]),
          tempo: leitura(txt(por("Tempo restante da semana:")!).replace(/^Tempo restante da semana: /, "")),
          restricao: pr ? leitura(txt(pr).replace(/^Restrição teórica \(motor de capacidade\): ?/, "")) : null,
          projecao: projRotas ? "rotas" : num(txt(pj!)),
          deficit: pd ? num(txt(pd)) : null,
          wip: !!por("Limitação conhecida"),
          fatores: lista("Contextos usados no fator provável"), restricoes: lista("Restrições observadas"),
          acoes: [...det.querySelectorAll("button")].map(txt),
        };
      }
      return {
        estado: ROT[txt(cab.querySelector(".stx-performance-badge"))], selo: txt(cab.querySelector(".stx-performance-badge")), produto: txt(cab.querySelector("p.stx-panel-title")),
        previsto: leitura(m[1]), acabado: leitura(m[2]), falta: leitura(m[3]), teorica: cap ? leitura(cap[1]) : "∅", provavel: cap ? leitura(cap[2]) : "∅", rotas, detalhe,
      };
    });
    // aba Recursos e evidências
    let recursos: unknown = null;
    const titRec = [...raiz.querySelectorAll("h2, h3, p.stx-panel-title")].find((x) => txt(x) === "Recursos mais pressionados");
    if (titRec) {
      const sec = titRec.closest(".stx-section, section")!;
      const indisp = txt(sec).includes(MSG);
      const linhas = [...sec.querySelectorAll(".stx-ind-tabela-linha")].map((l) => [...l.querySelectorAll(":scope > span")].map((s) => leitura(txt(s))));
      const blocoPor = (t: string) => { const h = [...raiz.querySelectorAll("h2, h3, p.stx-panel-title")].find((x) => txt(x) === t); const s = h?.closest(".stx-section, section"); if (!s) return null;
        const vazio = s.querySelector(".stx-empty, [data-campo=\"vazio\"]"); if (vazio) return { vazio: txt(vazio) };
        const lin = novo ? [...s.querySelectorAll("[data-campo=\"linha\"]")] : [...s.querySelectorAll(":scope > p.stx-panel-sub")].slice(1);
        return { linhas: lin.map((x) => num(txt(x))) }; };
      recursos = { indisp, linhas, fora: blocoPor("Produção não programada"), semProducao: blocoPor("Sem produção (registros explícitos)") };
    }
    const avisoRotas = tudo.includes(MSG);
    return { ...base, tempo, contagens, itens, recursos, avisoRotas, carregando: /Carregando…/.test(tudo) };
  }, [tela, FRASES_INCERTEZA] as const);
}

/** Rede: tudo o que a tela pediu ao gateway local (Supabase simulado). */
function gravadorRede(page: Page) {
  const reqs: { chave: string; status: number; hash: string }[] = [];
  page.on("response", async (r) => {
    const u = r.url(); const GW = (process.env.E2E_GATEWAY || "http://127.0.0.1:54323").replace(/^http:\/\//, ""); if (!u.includes(GW)) return; // Fase 9: porta do bloco por variável
    const q = r.request();
    let corpo = ""; try { corpo = (await r.body()).toString("utf8"); } catch { corpo = "<sem corpo>"; }
    const url = decodeURIComponent(u.replace(`http://${GW}`, ""));
    reqs.push({ chave: `${q.method()} ${url} ${q.postData() ?? ""}`, status: r.status(), hash: crypto.createHash("sha256").update(corpo).digest("hex").slice(0, 16) });
  });
  return reqs;
}

const ROTEIROS: Record<"desvios" | "validacao", { rota: string; roteiro: (page: Page, c: (n: string) => Promise<void>) => Promise<void> }> = {
  desvios: {
    rota: "/producao-real/desvios",
    roteiro: async (page, c) => {
      await c("inicial");
      for (let i = 1; i <= 6; i++) { await escolher(page, "Tipo de desvio", i); await c(`tipo:${i}`); }
      await escolher(page, "Tipo de desvio", 0);
      for (let i = 1; i <= 3; i++) { await escolher(page, "Severidade", i); await c(`sev:${i}`); }
      await escolher(page, "Severidade", 0);
      await escolher(page, "Produto", 1); await c("produto:1"); await escolher(page, "Produto", 0);
      await escolher(page, "Máquina", 1); await c("maquina:1"); await escolher(page, "Máquina", 0);
      // combinação que esvazia a fila (estado vazio)
      await escolher(page, "Tipo de desvio", 5); await escolher(page, "Severidade", 3); await c("vazio"); await escolher(page, "Tipo de desvio", 0); await escolher(page, "Severidade", 0);
      // Incidentes abertos por chave estável (título + contexto + janela; ordem alfabética; só chaves únicas).
      const itens = page.locator("[data-desvio-item], .stx-section > div > .stx-queue-item");
      const chaves = async () => (await canonico(page, "desvios") as { fila: { titulo: string; contexto: string; janela: string }[] }).fila.map((f) => `${f.titulo} | ${f.contexto} | ${f.janela}`);
      const todas = await chaves();
      const unicas = todas.filter((k, i) => todas.indexOf(k) === i && todas.lastIndexOf(k) === i).sort();
      // 3 primeiras + as que têm efeitos/fatores (para cobrir impactos/possíveis fatores/nota de incidente)
      const comEfeito = (await canonico(page, "desvios") as { fila: { titulo: string; contexto: string; janela: string; efeitos: number }[] }).fila
        .filter((f) => f.efeitos > 0).map((f) => `${f.titulo} | ${f.contexto} | ${f.janela}`).filter((k) => unicas.includes(k)).sort().slice(0, 3);
      const alvo = [...new Set([...unicas.slice(0, 3), ...comEfeito])];
      const abrirPorChave = async (k: string) => { const idx = (await chaves()).indexOf(k); await itens.nth(idx).locator("button", { hasText: /^\s*Ver evidências\s*$/ }).click(); await page.waitForTimeout(350); };
      const fechar = async () => { await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ocultar\s*$/ }).first().click(); await page.waitForTimeout(250); };
      for (let i = 0; i < alvo.length; i++) { await abrirPorChave(alvo[i]); await c(`evidencias:${i}`); await fechar(); }
      if (alvo.length) {
        await abrirPorChave(alvo[0]);
        const destinos = page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver (na|em) / });
        if (await destinos.count()) { await destinos.first().click(); await page.waitForURL((u) => !u.pathname.endsWith("/desvios"), { timeout: 60_000 }); await expect(page.locator(".stx-content-wrapper .stx-ind-tab").first()).toBeVisible({ timeout: 120_000 }); await esperarCarregar(page); await c("navegou"); }
      }
    },
  },
  validacao: {
    rota: "/producao-real/validacao-previsao",
    roteiro: async (page, c) => {
      await c("inicial");
      await page.locator(".stx-content-wrapper button", { hasText: /^\s*Recursos e evidências\s*$/ }).click(); await page.waitForTimeout(300); await c("aba:recursos");
      await page.locator(".stx-content-wrapper button", { hasText: /^\s*Produtos programados\s*$/ }).click(); await page.waitForTimeout(300); await c("aba:produtos");
      const n = await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver detalhe\s*$/ }).count();
      for (let i = 0; i < n; i++) {
        await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver detalhe\s*$/ }).nth(i).click(); await page.waitForTimeout(300); await c(`detalhe:${i}`);
        await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ocultar\s*$/ }).first().click(); await page.waitForTimeout(250);
      }
      await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver detalhe\s*$/ }).first().click(); await page.waitForTimeout(300);
      await page.locator(".stx-content-wrapper button", { hasText: /^\s*Ver Desvios\s*$/ }).click(); await page.waitForURL((u) => u.pathname.endsWith("/desvios")); await c("navegou");
    },
  },
};

const PERFIS: PerfilId[] = ["admin", "historico", "histprev", "operador"];

for (const tela of ["desvios", "validacao"] as const) {
  for (const perfil of PERFIS) {
    test(`${tela} — ${perfil}`, async ({ browser }) => {
      const { ctx, page, externos } = await novaPagina(browser, perfil);
      const rede = gravadorRede(page);
      const erros: string[] = [];
      page.on("console", (m) => { if (m.type() === "error") erros.push(m.text().slice(0, 300)); });
      page.on("pageerror", (e) => erros.push(`pageerror: ${e.message.slice(0, 300)}`));
      const estados: Record<string, Estado> = {};
      await abrir(page, ROTEIROS[tela].rota);
      // A rede é registrada só até o fim da carga inicial (o roteiro navega para outra tela no fim).
      const coletar = async (nome: string) => { estados[nome] = await canonico(page, nome === "navegou" ? "desvios" : tela); };
      const negado = await page.getByText("Acesso restrito").count();
      const redeCarga = [...rede];
      if (negado) await coletar("acesso-negado"); else await ROTEIROS[tela].roteiro(page, coletar);
      await ctx.close();
      expect(externos, "requisições externas").toEqual([]);
      const saida = { estados, rede: redeCarga.map((r) => `${r.chave} → ${r.status} ${r.hash}`).sort(), console: erros };
      const arq = `${tela}-${perfil}.json`;
      if (PREFIXO === "antes") { gravarJson(path.join(PASTA_REF, "semantico", process.env.E2E_RODADA || "r1", arq), saida); return; }
      gravarJson(path.join(PASTA_RESULT, "semantico", arq), saida);
      const pasta = path.join(PASTA_REF, "semantico");
      const rodadas = fs.readdirSync(pasta).filter((d) => /^r\d+$/.test(d)).sort().map((d) => JSON.parse(fs.readFileSync(path.join(pasta, d, arq), "utf8")) as typeof saida);
      // As rodadas foram gravadas antes do trim() na normalização do texto de "vazio" (espaço final): aplicado aqui aos dois lados.
      for (const r of rodadas) for (const e of Object.values(r.estados)) if (typeof (e as { vazio?: unknown }).vazio === "string") (e as { vazio: string }).vazio = (e as { vazio: string }).vazio.trim();
      const relatorio: string[] = [];
      // 1) estados: cada estado do DEPOIS igual a pelo menos uma rodada do ANTES (ordem de empates é pré-existente e varia).
      for (const k of new Set([...Object.keys(estados), ...Object.keys(rodadas[0].estados)])) {
        const d = estados[k];
        const iguais = rodadas.filter((r) => JSON.stringify(r.estados[k]) === JSON.stringify(d));
        if (iguais.length) continue;
        // ORDEM: mesmo conteúdo, mesma sequência de severidades, só empates em outra ordem
        const ordenado = (e: Estado | undefined) => e && JSON.stringify({ ...e, fila: Array.isArray(e.fila) ? [...(e.fila as unknown[])].map((x) => JSON.stringify(x)).sort() : e.fila });
        const sevs = (e: Estado | undefined) => e && Array.isArray(e.fila) ? (e.fila as { sev: string }[]).map((f) => f.sev).join(",") : "";
        if (rodadas.some((r) => ordenado(r.estados[k]) === ordenado(d) && sevs(r.estados[k]) === sevs(d))) { relatorio.push(`CLASSIFICADO ${k}: ORDEM (mesmos itens e mesma sequência de severidades; só empates em outra ordem)`); continue; }
        relatorio.push(`DIFERENTE ${k}:\n  ANTES : ${JSON.stringify(rodadas[0].estados[k]).slice(0, 1500)}\n  DEPOIS: ${JSON.stringify(d).slice(0, 1500)}`);
      }
      // 2) rede: mesmas requisições, mesmos corpos e respostas
      if (!rodadas.some((r) => JSON.stringify(r.rede) === JSON.stringify(saida.rede))) relatorio.push(`DIFERENTE rede:\n  ANTES : ${rodadas[0].rede.join("\n          ")}\n  DEPOIS: ${saida.rede.join("\n          ")}`);
      // 3) console: nenhum erro novo
      const novos = erros.filter((e) => !rodadas.some((r) => r.console.includes(e)));
      if (novos.length) relatorio.push(`ERROS NOVOS no console: ${novos.join(" | ")}`);
      fs.writeFileSync(path.join(PASTA_RESULT, "semantico", `diff-${tela}-${perfil}.txt`), relatorio.join("\n") || "IDÊNTICO", "utf8");
      expect(relatorio.filter((l) => !l.startsWith("CLASSIFICADO")), `diferenças ${tela}/${perfil}`).toEqual([]);
    });
  }
}
