import { describe, it, expect } from "vitest";
import { pecasInteiras } from "../pecasInteiras";

describe("pecasInteiras — peças completas sem perder 1 peça por erro de ponto flutuante", () => {
  it("resultado matematicamente inteiro que chega como x,9999999… vira o inteiro (caso real 625)", () => {
    const horas = 96 / 60 + 96 / 60 + 96 / 60; // 4,800000000000001 em double
    const tempoPorPeca = horas / 300;
    const razao = 10 / (tempoPorPeca * 1000); // 0,6249999999999999
    expect(Math.floor(1000 * razao)).toBe(624); // comportamento antigo
    expect(pecasInteiras(1000 * razao)).toBe(625);
  });
  it("inteiros exatos continuam iguais", () => {
    for (const n of [0, 1, 625, 1_000_000]) expect(pecasInteiras(n)).toBe(n);
  });
  it("frações legítimas continuam arredondadas para BAIXO", () => {
    expect(pecasInteiras(624.4)).toBe(624);
    expect(pecasInteiras(624.999)).toBe(624);
    expect(pecasInteiras(999_999.9999)).toBe(999_999);
  });
  it("logo acima de um inteiro não muda", () => {
    expect(pecasInteiras(625.0000001)).toBe(625);
  });
});
