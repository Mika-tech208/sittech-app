// Converte uma capacidade em peças (número real) para peças INTEIRAS completas.
//
// Por que não `Math.floor` puro: as durações dos períodos viram horas por divisões que não são exatas em binário
// (ex.: 96/60 = 1,6000000000000000888…). Somadas e multiplicadas, um resultado matematicamente inteiro (625) chega
// como 624,99999999999990 e o floor puro devolve 624 — uma peça a menos (diagnóstico em
// docs/precision-ui/qualidade/arredondamento-possivel.md, decisão de 02/12/2026).
//
// A tolerância absoluta de 1e-9 só absorve esse erro de representação (poucos ulps): uma fração LEGÍTIMA
// (ex.: 624,4 ou 624,999) continua sendo arredondada para BAIXO. Nunca arredonda para cima de verdade.
export const TOLERANCIA_PECAS = 1e-9;

export function pecasInteiras(x: number): number {
  return Math.floor(x + TOLERANCIA_PECAS);
}
