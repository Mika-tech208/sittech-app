// Precision UI (refino do Apontamento): a "parada agora" é uma CONDIÇÃO da máquina, independente da SITUAÇÃO do
// apontamento no período (pendente, apontada, sem produção). Só apresentação: nenhuma consulta nem regra nova.
//
// Fonte única: `estadoMaquina` de useProducaoRealPainel, que já vem de `ocorrencias_maquina` com `encerrada_em is null`
// (uma ocorrência aberta por máquina: índice único idx_ocorrencias_maquina_aberta_unica). O cartão "PARADA AGORA" e a
// contagem "N paradas agora" da legenda usam a MESMA função, sobre a MESMA lista da grade — não há como divergirem.

export type MaquinaComCondicao = { estadoMaquina: "operando" | "parada" };

/** A máquina tem ocorrência de parada aberta agora (marca o cartão "PARADA AGORA"). */
export function estaParadaAgora(m: MaquinaComCondicao): boolean {
  return m.estadoMaquina === "parada";
}

/** Quantas máquinas DA GRADE estão paradas agora (= ocorrências abertas dessas máquinas, uma por máquina). */
export function contarParadasAgora(grade: readonly MaquinaComCondicao[]): number {
  return grade.filter(estaParadaAgora).length;
}
