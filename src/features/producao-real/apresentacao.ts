// Fase 8 / Frente C — formatação SÓ de apresentação (pt-BR) para Desvios e Validação da previsão.
// Nenhuma fórmula, limite ou decisão: recebe números/textos já calculados pelos motores e só muda a grafia.
// Indisponível (null/undefined/NaN/±Infinity) devolve null: quem chama mostra "—" + motivo curto, nunca 0.

const decimal1 = new Intl.NumberFormat("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 });

function valido(n: number | null | undefined): n is number {
  return typeof n === "number" && Number.isFinite(n);
}

/** 1 casa decimal em pt-BR ("96,8"); null quando indisponível. */
export function decimalPtBR(n: number | null | undefined): string | null {
  return valido(n) ? decimal1.format(n) : null;
}

/** Percentual com 1 casa ("96,8%"); null quando indisponível. */
export function percentualPtBR(n: number | null | undefined): string | null {
  const t = decimalPtBR(n);
  return t === null ? null : `${t}%`;
}

/** Variação percentual com sinal explícito quando positiva ("+12,3%"), como a tela já mostrava. */
export function variacaoPtBR(n: number | null | undefined): string | null {
  const t = percentualPtBR(n);
  return t === null ? null : `${(n as number) > 0 ? "+" : ""}${t}`;
}

/** Horas com 1 casa ("31,6 h"); null quando indisponível. */
export function horasPtBR(n: number | null | undefined): string | null {
  const t = decimalPtBR(n);
  return t === null ? null : `${t} h`;
}

/**
 * Textos prontos dos motores trazem percentuais com ponto ("caiu de 96.8% para 85.2%", via toFixed).
 * Só a grafia do separador decimal de PERCENTUAIS muda ("96,8%"); nenhum outro número ou palavra é tocado.
 */
export function percentuaisDoTextoPtBR(texto: string): string {
  return texto.replace(/(\d)\.(\d+)(?=\s?%)/g, "$1,$2");
}

/** Saída dos formatadores antigos ("N/A") tratada como indisponível. */
export function ouIndisponivel(texto: string | null | undefined): string | null {
  return texto === null || texto === undefined || texto === "N/A" || texto === "" ? null : texto;
}
