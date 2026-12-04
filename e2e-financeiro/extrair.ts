// Extração NORMALIZADA do conteúdo das 5 telas — mesmo formato para a tela ANTIGA (classes stx-*, 988cc99) e a NOVA
// (Precision UI, marcadores data-f7*). O que se compara: textos, números já formatados, ordem das listas, tons (cor
// semântica por margem), estados vazios, rótulos de ações e campos. Layout e classes NÃO entram.
import type { Page } from "@playwright/test";

export type Tom = "" | "critico" | "atencao" | "positivo";

/** Código executado no navegador: utilitários comuns. */
const UTIL = `
  const T = (el) => (el ? (el.textContent || "") : "").replace(/\\s+/g, " ").trim();
  const MAPA = { danger: "critico", warning: "atencao", accent: "positivo", "text-3": "" };
  const tomEstilo = (el) => { const m = ((el && el.getAttribute("style")) || "").match(/var\\(--(danger|warning|accent|text-3)\\)/); return m ? MAPA[m[1]] : ""; };
  const tomNovo = (el) => (el && el.closest("[data-tom]") ? el.closest("[data-tom]").getAttribute("data-tom") : "") || "";
  const q = (r, s) => (r ? r.querySelector(s) : null);
  const qa = (r, s) => (r ? [...r.querySelectorAll(s)] : []);
  const secaoPorTitulo = (titulo) => qa(document, ".stx-section").find((s) => T(q(s, ".stx-panel-title")).startsWith(titulo)) || null;
  const novo = (k, r = document) => q(r, '[data-f7="' + k + '"]');
  const NV = (k, r) => { const e = novo(k, r); return e ? { label: T(q(e, "[data-f7-l]")), valor: T(q(e, "[data-f7-v]")), sub: T(q(e, "[data-f7-s]")), tom: tomNovo(q(e, "[data-f7-v]") || e), tomSub: tomNovo(q(e, "[data-f7-s]")) } : null; };
  const linhasNovo = (r) => qa(r, "[data-f7-linha]").map((l) => [T(q(l, "[data-f7-l]")), T(q(l, "[data-f7-v]"))]);
  const eixoX = (r) => qa(r, ".recharts-cartesian-axis-tick-value").map(T);
  const legenda = (r) => qa(r, ".recharts-legend-item-text").map(T);
  const ehNovo = !!document.querySelector("[data-f7-tela]");
`;

export async function extrairInicio(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    if (!ehNovo) {
      const aviso = T(q(document, '[data-testid="aviso-preco-oculto"]'));
      const titulo = T(q(document, "h1.stx-title"));
      const saudacao = T(q(document, ".stx-saudacao"));
      const linhas = (s) => qa(s, ".stx-rateio-line").map((l) => [T(q(l, ".l")), T(q(l, ".v"))]);
      const outrosSec = secaoPorTitulo("Outros indicadores");
      const hero = q(document, ".stx-home-hero-row");
      if (!hero) return { titulo, saudacao, aviso, outros: linhas(outrosSec), painel: null };
      const a = hero.children[0], b = q(hero, ".stx-home-hero-secondary");
      const stats = qa(document, ".stx-home-stats-grid > div").map((d) => ({ label: T(q(d, ".stx-home-stat-label")), valor: T(q(d, ".stx-home-stat-value")), sub: T(q(d, ".stx-home-stat-sub")), tomSub: tomEstilo(q(d, ".stx-home-stat-sub")) }));
      const tend = secaoPorTitulo("Tendência dos últimos meses");
      const sem = secaoPorTitulo("Semana atual");
      const alerta = q(sem, ".stx-alerta-caixa");
      return { titulo, saudacao, aviso, outros: linhas(outrosSec), painel: {
        lucro: { label: T(q(a, ".stx-home-hero-label")), valor: T(q(a, ".stx-home-hero-value")), sub: T(q(a, ".stx-home-hero-sub")), tom: tomEstilo(q(a, ".stx-home-hero-value")) },
        bruto: { label: T(q(b, ".stx-home-hero-label")), valor: T(q(b, ".stx-home-sec-value")), sub: T(q(b, ".stx-home-hero-sub-small")) },
        stats, nota: T(q(document, ".stx-home-empty-nota")),
        tendencia: { titulo: T(q(tend, ".stx-panel-title")), vazio: T(q(tend, ".stx-empty")), meses: eixoX(tend), legenda: legenda(tend) },
        semana: { titulo: T(q(sem, ".stx-panel-title")), periodo: T(q(sem, ".stx-panel-sub")), linhas: linhas(sem), alerta: T(alerta), alertaOk: alerta ? alerta.classList.contains("ok") : null },
      } };
    }
    const raiz = q(document, '[data-f7-tela="inicio"]');
    const titulo = T(novo("titulo", raiz)), saudacao = T(novo("saudacao", raiz));
    const aviso = T(q(raiz, '[data-testid="aviso-preco-oculto"]'));
    const outros = linhasNovo(novo("outros", raiz));
    if (!novo("lucro", raiz)) return { titulo, saudacao, aviso, outros, painel: null };
    const l = NV("lucro", raiz), b = NV("bruto", raiz);
    const stats = qa(novo("stats", raiz), "[data-f7-stat]").map((d) => ({ label: T(q(d, "[data-f7-l]")), valor: T(q(d, "[data-f7-v]")), sub: T(q(d, "[data-f7-s]")), tomSub: tomNovo(q(d, "[data-f7-s]")) }));
    const tend = novo("tendencia", raiz), sem = novo("semana", raiz), alerta = novo("alerta", sem);
    return { titulo, saudacao, aviso, outros, painel: {
      lucro: { label: l.label, valor: l.valor, sub: l.sub, tom: l.tom }, bruto: { label: b.label, valor: b.valor, sub: b.sub },
      stats, nota: T(novo("nota", raiz)),
      tendencia: { titulo: T(q(tend, "[data-f7-titulo]")), vazio: T(q(tend, "[data-f7-vazio]")), meses: eixoX(tend), legenda: legenda(tend) },
      semana: { titulo: T(q(sem, "[data-f7-titulo]")), periodo: T(q(sem, "[data-f7-periodo]")), linhas: linhasNovo(sem), alerta: T(alerta), alertaOk: alerta ? alerta.getAttribute("data-ok") === "1" : null },
    } };
  })()`);
}

export async function extrairCustos(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    if (!ehNovo) {
      const box = q(document, ".stx-total-box");
      const fixos = secaoPorTitulo("Custos fixos"), pont = secaoPorTitulo("Custos pontuais"), cat = secaoPorTitulo("Por categoria");
      const ent = (s) => qa(s, ".stx-entry").map((e) => ({ desc: T(q(e, ".stx-entry-desc")).replace(/pausado$/, "").trim(), pausado: !!q(e, ".stx-badge"), cat: T(q(e, ".stx-entry-meta")), valor: T(q(e, ".stx-entry-value")), acoes: qa(e, "button").map((x) => x.getAttribute("title")) }));
      return {
        mes: T(q(document, ".stx-month-label")), aviso: T(q(document, '[data-testid="aviso-preco-oculto"]')),
        total: { label: T(q(box, ".stx-total-label")), valor: T(q(box, ".stx-total-value")), split: T(q(box, ".stx-total-split")) },
        fixos: { titulo: T(q(fixos, ".stx-panel-title")), sub: T(q(fixos, ".stx-panel-sub")), novo: T(q(fixos, ".stx-add-btn")), vazio: T(q(fixos, ".stx-empty")), itens: ent(fixos) },
        pontuais: { titulo: T(q(pont, ".stx-panel-title")), sub: T(q(pont, ".stx-panel-sub")), novo: T(q(pont, ".stx-add-btn")), vazio: T(q(pont, ".stx-empty")), itens: ent(pont) },
        categorias: { titulo: T(q(cat, ".stx-panel-title")), vazio: T(q(cat, ".stx-empty")), itens: qa(cat, ".stx-cat-row").map((r) => [T(q(r, ".stx-cat-name")), T(q(r, ".stx-cat-value")), Math.round(parseFloat(q(r, ".stx-cat-bar-fill").style.width) * 10) / 10]) },
      };
    }
    const raiz = q(document, '[data-f7-tela="custos"]');
    const tot = NV("total", raiz);
    const lista = (k) => { const s = novo(k, raiz); return { titulo: T(q(s, "[data-f7-titulo]")), sub: T(q(s, "[data-f7-sub]")), novo: T(q(s, "[data-f7-novo]")), vazio: T(q(s, "[data-f7-vazio]")),
      itens: qa(s, "[data-f7-item]").map((e) => ({ desc: T(q(e, "[data-f7-desc]")), pausado: !!q(e, "[data-f7-pausado]"), cat: T(q(e, "[data-f7-cat]")), valor: T(q(e, "[data-f7-v]")), acoes: qa(e, "[data-f7-acao]").map((x) => x.getAttribute("title")) })) }; };
    const cat = novo("categorias", raiz);
    return {
      mes: T(novo("mes", raiz)), aviso: T(q(raiz, '[data-testid="aviso-preco-oculto"]')),
      total: { label: tot.label, valor: tot.valor, split: tot.sub },
      fixos: lista("fixos"), pontuais: lista("pontuais"),
      categorias: { titulo: T(q(cat, "[data-f7-titulo]")), vazio: T(q(cat, "[data-f7-vazio]")), itens: qa(cat, "[data-f7-item]").map((r) => [T(q(r, "[data-f7-l]")), T(q(r, "[data-f7-v]")), q(r, "[data-f7-barra]") ? Math.round(parseFloat(q(r, "[data-f7-barra]").style.width) * 10) / 10 : null]) },
    };
  })()`);
}

/** Formulário aberto (custo fixo/pontual/lançamento): rótulos, placeholders, opções e botões. */
export async function extrairFormulario(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    const f = q(document, "[data-f7-form]") || q(document, ".stx-form");
    if (!f) return null;
    return {
      rotulos: qa(f, "label").map(T).filter(Boolean),
      campos: qa(f, "input, select").filter((i) => i.type !== "hidden").map((i) => ({ tipo: i.tagName === "SELECT" ? "select" : i.type, ph: i.getAttribute("placeholder") || "", valor: i.value, opcoes: i.tagName === "SELECT" ? [...i.options].map((o) => o.textContent) : undefined })),
      botoes: qa(f, "button").map(T).filter(Boolean),
    };
  })()`);
}

export async function extrairFaturamento(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    if (!ehNovo) {
      const box = q(document, ".stx-total-box");
      const lan = secaoPorTitulo("Faturamento por data"), cus = secaoPorTitulo("Custos do mês"), res = secaoPorTitulo("Resultado de"), his = secaoPorTitulo("Histórico mensal");
      const dest = q(res, ".stx-destaque-box");
      return {
        mes: T(q(document, ".stx-month-label")), aviso: T(q(document, '[data-testid="aviso-preco-oculto"]')),
        cabecalho: { label: T(q(box, ".stx-total-label")), valor: T(q(box, ".stx-total-value")), tom: tomEstilo(q(box, ".stx-total-value")), split: T(q(box, ".stx-total-split")) },
        lancamentos: { titulo: T(q(lan, ".stx-panel-title")), sub: T(q(lan, ".stx-panel-sub")), novo: T(q(lan, ".stx-add-btn")), vazio: T(q(lan, ".stx-empty")),
          itens: qa(lan, ".stx-entry").map((e) => ({ desc: T(q(e, ".stx-entry-desc")), data: T(q(e, ".stx-entry-meta")), valor: T(q(e, ".stx-entry-value")), acoes: qa(e, "button").map((x) => x.getAttribute("title")) })),
          bruto: T(q(lan, ".stx-custos-total")) },
        custos: { titulo: T(q(cus, ".stx-panel-title")), sub: T(q(cus, ".stx-panel-sub")), preencher: T(q(cus, ".stx-add-btn")), campos: qa(cus, ".stx-form > div").map((d) => [T(q(d, "label")), q(d, "input").value, q(d, "input").getAttribute("placeholder")]) },
        resultado: { titulo: T(q(res, ".stx-panel-title")), linhas: qa(res, ".stx-rateio-line").map((l) => [T(q(l, ".l")), T(q(l, ".v"))]), lucroLabel: T(q(dest, ".stx-destaque-label")), lucro: T(q(dest, ".stx-destaque-value")), tom: tomEstilo(q(dest, ".stx-destaque-value")), pct: T(q(dest, ".stx-destaque-sub")) },
        historico: { titulo: T(q(his, ".stx-panel-title")), vazio: T(q(his, ".stx-empty")), cab: qa(his, ".stx-hist-head span").map(T),
          linhas: qa(his, ".stx-hist-row:not(.stx-hist-head)").map((r) => [...r.children].map((c) => T(c)).concat([tomEstilo(r.children[3]), tomEstilo(r.children[4])])) },
      };
    }
    const raiz = q(document, '[data-f7-tela="faturamento"]');
    const cab = NV("cabecalho", raiz);
    const lan = novo("lancamentos", raiz), cus = novo("custos", raiz), res = novo("resultado", raiz), his = novo("historico", raiz);
    const lucro = NV("lucro", res);
    return {
      mes: T(novo("mes", raiz)), aviso: T(q(raiz, '[data-testid="aviso-preco-oculto"]')),
      cabecalho: { label: cab.label, valor: cab.valor, tom: cab.tom, split: cab.sub },
      lancamentos: { titulo: T(q(lan, "[data-f7-titulo]")), sub: T(q(lan, "[data-f7-sub]")), novo: T(q(lan, "[data-f7-novo]")), vazio: T(q(lan, "[data-f7-vazio]")),
        itens: qa(lan, "[data-f7-item]").map((e) => ({ desc: T(q(e, "[data-f7-desc]")), data: T(q(e, "[data-f7-cat]")), valor: T(q(e, "[data-f7-v]")), acoes: qa(e, "[data-f7-acao]").map((x) => x.getAttribute("title")) })),
        bruto: T(q(lan, "[data-f7-bruto]")) },
      custos: { titulo: T(q(cus, "[data-f7-titulo]")), sub: T(q(cus, "[data-f7-sub]")), preencher: T(q(cus, "[data-f7-preencher]")), campos: qa(cus, "[data-f7-campo]").map((d) => [T(q(d, "label")), q(d, "input").value, q(d, "input").getAttribute("placeholder")]) },
      resultado: { titulo: T(q(res, "[data-f7-titulo]")), linhas: linhasNovo(res), lucroLabel: lucro.label, lucro: lucro.valor, tom: lucro.tom, pct: lucro.sub },
      historico: { titulo: T(q(his, "[data-f7-titulo]")), vazio: T(q(his, "[data-f7-vazio]")), cab: qa(his, "thead th").map(T),
        linhas: qa(his, "tbody tr").map((r) => [...r.children].map((c) => T(c)).concat([tomNovo(r.children[3].firstElementChild || r.children[3]), tomNovo(r.children[4].firstElementChild || r.children[4])])) },
    };
  })()`);
}

export async function extrairBI(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    if (!ehNovo) {
      const box = q(document, ".stx-total-box");
      const graficos = qa(document, ".stx-section").filter((s) => q(s, ".stx-chart-header")).map((s) => ({ titulo: T(q(s, ".stx-panel-title")), tipo: T(q(s, ".stx-chart-type-toggle button.active")), opcoes: qa(s, ".stx-chart-type-toggle button").map(T), meses: eixoX(s), legenda: legenda(s), legendaCores: qa(s, ".stx-legenda-cores span").map(T) }));
      const pizza = secaoPorTitulo("Custos do mês atual por categoria");
      return {
        aviso: T(q(document, '[data-testid="aviso-preco-oculto"]')),
        cabecalho: { label: T(q(box, ".stx-total-label")), valor: T(q(box, ".stx-total-value")), split: T(q(box, ".stx-total-split")) },
        modos: qa(document, ".stx-bi-filtro-modos button").map((b) => T(b) + (b.classList.contains("active") ? "*" : "")),
        campos: qa(document, ".stx-bi-filtro-campos > div").map((d) => [T(q(d, "label")), q(d, "input") ? q(d, "input").value : ""]),
        cards: qa(document, ".stx-bi-stats .stx-destaque-box").map((d) => ({ label: T(q(d, ".stx-destaque-label")), valor: T(q(d, ".stx-destaque-value")), sub: T(q(d, ".stx-destaque-sub")), tom: tomEstilo(q(d, ".stx-destaque-value")) })),
        vazio: T(q(document, ".stx-content .stx-empty")), graficos,
        pizza: pizza ? { titulo: T(q(pizza, ".stx-panel-title")), sub: T(q(pizza, ".stx-panel-sub")), fatias: qa(pizza, ".recharts-pie-labels text, .recharts-pie-label-text").map(T) } : null,
      };
    }
    const raiz = q(document, '[data-f7-tela="bi"]');
    const cab = NV("cabecalho", raiz);
    const graficos = qa(raiz, "[data-f7-grafico]").map((s) => ({ titulo: T(q(s, "[data-f7-titulo]")), tipo: T(q(s, ".stx-chart-type-toggle button.active")), opcoes: qa(s, ".stx-chart-type-toggle button").map(T), meses: eixoX(s), legenda: legenda(s), legendaCores: qa(s, "[data-f7-legenda] span").map(T) }));
    const pizza = novo("pizza", raiz);
    return {
      aviso: T(q(raiz, '[data-testid="aviso-preco-oculto"]')),
      cabecalho: { label: cab.label, valor: cab.valor, split: cab.sub },
      modos: qa(novo("modos", raiz), "button").map((b) => T(b) + (b.getAttribute("aria-pressed") === "true" ? "*" : "")),
      campos: qa(novo("campos", raiz), "[data-f7-campo]").map((d) => [T(q(d, "label")), q(d, "input") ? q(d, "input").value : ""]),
      cards: qa(novo("cards", raiz), "[data-f7-stat]").map((d) => ({ label: T(q(d, "[data-f7-l]")), valor: T(q(d, "[data-f7-v]")), sub: T(q(d, "[data-f7-s]")), tom: tomNovo(q(d, "[data-f7-v]")) })),
      vazio: T(novo("vazio", raiz)), graficos,
      pizza: pizza ? { titulo: T(q(pizza, "[data-f7-titulo]")), sub: T(q(pizza, "[data-f7-sub]")), fatias: qa(pizza, ".recharts-pie-labels text, .recharts-pie-label-text").map(T) } : null,
    };
  })()`);
}

export async function extrairCustoHora(page: Page) {
  return page.evaluate(`(() => { ${UTIL}
    const acesso = T(q(document, ".stx-acesso-negado, [data-testid='acesso-negado']"));
    if (!ehNovo) {
      const per = secaoPorTitulo("Períodos de trabalho"), ind = secaoPorTitulo("Indicadores principais"), op = secaoPorTitulo("Custo por operação");
      if (!per) return { acesso: acesso || T(q(document, ".stx-content-wrapper, .stx-layout")).slice(0, 200) };
      return {
        titulo: T(q(document, ".stx-prod-h1")), sub: T(q(document, ".stx-prod-count")),
        periodosTitulo: T(q(per, ".stx-panel-title")), periodosSub: T(q(per, ".stx-panel-sub")),
        periodos: qa(per, ".stx-periodo-row").map((r) => [T(q(r, ".stx-periodo-nome")), ...qa(r, "input").map((i) => i.value), T(q(r, ".stx-periodo-ate")), T(q(r, ".stx-periodo-duracao"))]),
        diasUteis: [T(q(per, "label.stx-label")), q(per, "input:not([type=time])").value, q(per, "input:not([type=time])").getAttribute("placeholder")],
        linhas: qa(per, ".stx-rateio-line").map((l) => [T(q(l, ".l")), T(q(l, ".v"))]),
        indicadoresTitulo: T(q(ind, ".stx-panel-title")),
        destaques: qa(ind, ".stx-destaque-box").map((d) => [T(q(d, ".stx-destaque-label")), T(q(d, ".stx-destaque-value")), T(q(d, ".stx-destaque-sub"))]),
        operacoesTitulo: T(q(op, ".stx-panel-title")), vazio: T(q(op, ".stx-empty")),
        operacoes: qa(op, ".stx-op-group").map((g) => ({ titulo: T(q(g, ".stx-op-group-title")), resumo: qa(g, ".stx-op-summary-item").map((i) => [T(q(i, ".stx-op-summary-label")), T(q(i, ".stx-op-summary-value"))]), funcs: qa(g, ".stx-op-func-line").map((f) => [T(q(f, ".n")), T(q(f, ".v")), f.classList.contains("paused")]) })),
      };
    }
    const raiz = q(document, '[data-f7-tela="custo-hora"]');
    const per = novo("periodos", raiz), ind = novo("indicadores", raiz), op = novo("operacoes", raiz);
    return {
      titulo: T(novo("titulo", raiz)), sub: T(novo("subtitulo", raiz)),
      periodosTitulo: T(q(per, "[data-f7-titulo]")), periodosSub: T(q(per, "[data-f7-sub]")),
      periodos: qa(per, "[data-f7-periodo]").map((r) => [T(q(r, "[data-f7-l]")), ...qa(r, "input").map((i) => i.value), T(q(r, "[data-f7-ate]")), T(q(r, "[data-f7-v]"))]),
      diasUteis: [T(q(novo("dias-uteis", per), "label")), q(novo("dias-uteis", per), "input").value, q(novo("dias-uteis", per), "input").getAttribute("placeholder")],
      linhas: linhasNovo(novo("horas", per)),
      indicadoresTitulo: T(q(ind, "[data-f7-titulo]")),
      destaques: qa(ind, "[data-f7-stat]").map((d) => [T(q(d, "[data-f7-l]")), T(q(d, "[data-f7-v]")), T(q(d, "[data-f7-s]"))]),
      operacoesTitulo: T(q(op, "[data-f7-titulo]")), vazio: T(q(op, "[data-f7-vazio]")),
      operacoes: qa(op, "[data-f7-grupo]").map((g) => ({ titulo: T(q(g, "[data-f7-grupo-titulo]")), resumo: qa(g, "[data-f7-resumo]").map((i) => [T(q(i, "[data-f7-l]")), T(q(i, "[data-f7-v]"))]), funcs: qa(g, "[data-f7-func]").map((f) => [T(q(f, "[data-f7-l]")), T(q(f, "[data-f7-v]")), f.hasAttribute("data-inativo")]) })),
    };
  })()`);
}
