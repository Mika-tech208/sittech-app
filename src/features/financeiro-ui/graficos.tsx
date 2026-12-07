// Fase 8, Frente E — CONFIGURAÇÃO VISUAL dos gráficos financeiros (Início, Análise de faturamento).
// Só apresentação: cores, tinta de eixos/legendas e tooltip. Não recebe nem calcula dados; as regras de cor por margem
// continuam decididas por quem chama (corHexPorMargem etc.) e aqui são só TRADUZIDAS para a paleta de gráfico.
//
// Paleta DERIVADA (skill sittech-marca, regra 8: o manual não define cores de gráfico). Conferida com o validador da skill
// dataviz (scripts/validate_palette.js, --pairs all) contra a placa do Precision UI (#FAFAF8 claro / #181817 escuro):
//   séries  claro  azul-aço #3460A8 · ocre #A66A00 · verde #1A8C76   → todas as checagens PASS (pior par normal ΔE 17,3)
//   séries  escuro azul-aço #5B87D6 · ocre #C98A2E · verde #30B09B   → todas PASS (pior par normal ΔE 16,9); verde = oficial
//   estado  claro  crítico #B42318 · atenção #B07A00 · saudável #1A8C76 → todas PASS (pior CVD ΔE 10,4)
//   estado  escuro crítico #D0483E · atenção #C2952B · saudável #30B09B → todas PASS (pior CVD ΔE 10,7)
// Fase 9 (H2) — papel fixo de cada cor em TODOS os gráficos financeiros (antes o azul aparecia também em custos):
//   azul (serie1) = faturamento · ocre (serie2) = custos · verde/estado = lucro e margem · cinza (neutro) = 2ª parcela de
//   custo empilhada e contagens (nº de funcionários). neutro: claro #6E6E68 (5,0:1 na placa) / escuro #9C9C96 (6,4:1).
// Eixos e legendas usam a tinta do design system (--px-ink-3 / --px-ink-2), nunca a cor da série (AA ≥ 4,5:1).
import type { ReactNode } from "react";

export type TemaGrafico = "light" | "dark";

const PALETA = {
  light: {
    serie1: "#3460A8", serie2: "#A66A00", lucro: "#1A8C76", neutro: "#6E6E68",
    critico: "#B42318", atencao: "#B07A00", saudavel: "#1A8C76",
    eixo: "#62625C", tinta: "#1D1D1B", tinta2: "#45453F", grade: "#E2E2DD", linhaZero: "#808079", superficie: "#FAFAF8",
    cursor: "rgba(29,29,27,0.06)",
  },
  dark: {
    serie1: "#5B87D6", serie2: "#C98A2E", lucro: "#30B09B", neutro: "#9C9C96",
    critico: "#D0483E", atencao: "#C2952B", saudavel: "#30B09B",
    eixo: "#9C9C96", tinta: "#EDEDEA", tinta2: "#C2C2BC", grade: "#2B2B28", linhaZero: "#6E6E68", superficie: "#181817",
    cursor: "rgba(237,237,234,0.06)",
  },
} as const;

export function paletaGrafico(tema: string | undefined) {
  return PALETA[tema === "dark" ? "dark" : "light"];
}

/** Traduz a cor de ESTADO que a regra existente escolheu (cores.danger / cores.warning / cores.accent do THEMES)
 *  para o tom equivalente da paleta de gráfico. Não decide nada: só troca a tinta. */
export function corEstadoGrafico(tema: string | undefined, corDaRegra: string, cores: { danger: string; warning: string; accent: string }) {
  const p = paletaGrafico(tema);
  if (corDaRegra === cores.danger) return p.critico;
  if (corDaRegra === cores.warning) return p.atencao;
  if (corDaRegra === cores.accent) return p.saudavel;
  return corDaRegra;
}

/** Propriedades visuais comuns dos eixos (tinta AA, 12 px, linha discreta). */
export function eixoProps(tema: string | undefined) {
  const p = paletaGrafico(tema);
  return {
    tick: { fill: p.eixo, fontSize: 12 },
    axisLine: { stroke: p.grade },
    tickLine: false as const,
  };
}

/** Legenda no topo, alinhada à esquerda (não disputa espaço com os rótulos do eixo X), texto na tinta do sistema. */
export function legendaProps(tema: string | undefined) {
  const p = paletaGrafico(tema);
  return {
    verticalAlign: "top" as const,
    align: "left" as const,
    iconType: "square" as const,
    iconSize: 10,
    height: 30,
    wrapperStyle: { fontSize: 12, lineHeight: "16px", paddingBottom: 6 },
    formatter: (valor: ReactNode) => <span style={{ color: p.tinta2 }}>{valor}</span>,
    // Fase 9 (H2): legenda na ordem das séries (o padrão do recharts reordena por nome: "Custo total" vinha antes de
    // "Faturamento bruto"). Agora a 1ª série desenhada é a 1ª da legenda, em todos os gráficos.
    itemSorter: null,
  };
}
