// Refinamento 02/12 (só apresentação): vírgula decimal (pt-BR) nos números
// que a PRÓPRIA Visão geral formata. Embrulha a função compartilhada sem
// alterá-la: mesmo arredondamento (toFixed(1)), mesmo "N/A" para valor
// indisponível — só troca o separador decimal. Textos que já chegam prontos
// de motores (ex.: justificativaSeveridade dos desvios) NÃO passam por aqui.

import { formatarPercentualIndicador } from "@/features/producao-real/indicadores/format";

/** "101.2%" → "101,2%"; null/NaN → "N/A" (idêntico a formatarPercentualIndicador). */
export function formatarPercentualBR(pct: number | null | undefined): string {
  return formatarPercentualIndicador(pct).replace(".", ",");
}

/** Mesmo toFixed(1) de antes, com vírgula decimal: 12.5 → "12,5". */
export function formatarDecimalBR(n: number): string {
  return n.toFixed(1).replace(".", ",");
}
