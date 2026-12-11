// Fase 10 / D5 — exatamente 100% = capacidade totalmente usada (não sobrecarga); sobrecarga real continua sobrecarga.
// O motor calcularAlocacaoSemanal NÃO muda: os casos abaixo são os mesmos da Fase 9 (toleranciaSobrecarga.test.ts,
// branch analise/fase9-auditoria-historica) e conferem também que o resultado do motor é o de antes.
import { describe, it, expect } from "vitest";
import { calcularAlocacaoSemanal, calcularItensSemanaAgregados, prioridadeNeutra } from "@/features/capacidade/calculations";
import { classificarUsoOperacao, limiteResiduoArredondamento } from "@/features/capacidade/situacaoCapacidade";
import { TOLERANCIA_PECAS } from "@/lib/calculations/pecasInteiras";
import type { Produto, Maquina, PeriodoComDuracao, PrevisaoItem, RoteiroEtapaMetas } from "@/types/domain";

const maq1: Maquina = { id: "maq1", nome: "Máquina 1", operacao: "Etiquetar", ativo: true };
const metas = (m: Partial<RoteiroEtapaMetas>): RoteiroEtapaMetas => ({ m1: 0, m2: 0, m3: 0, t1: 0, t2: 0, t3: 0, ...m });
const item = (produtoId: string, quantidade: number, etapas: string[]): PrevisaoItem =>
  ({ id: `it-${produtoId}`, produtoId, produtoNome: produtoId, valorUnitario: 1, quantidade, maquinasPorEtapa: Object.fromEntries(etapas.map((e) => [e, ["maq1"]])) });
function produto(id: string, etapas: { id: string; metas: RoteiroEtapaMetas }[]): Produto {
  return { id, nome: id, referencia: "", valorUnitario: 1, ativo: true, prioridade: "media",
    roteiro: etapas.map((e) => ({ id: e.id, operacao: "Etiquetar", metas: e.metas, maquinasIds: ["maq1"] })) };
}
function rodar(prods: { prod: Produto; quantidade: number }[], periodos: PeriodoComDuracao[], capacidade: number) {
  const itens = prods.map(({ prod, quantidade }) => item(prod.id, quantidade, prod.roteiro.map((e) => e.id)));
  const r = calcularAlocacaoSemanal(calcularItensSemanaAgregados(itens), itens, prods.map((p) => p.prod), { maq1: capacidade }, periodos, [maq1], ["Etiquetar"], capacidade, 8, prioridadeNeutra);
  const u = r.usoPorOperacao[0];
  const limite = limiteResiduoArredondamento(r.resultados, periodos);
  return { r, u, limite, situacao: classificarUsoOperacao(u, limite), excessoH: -u.restante, pctTela: ((u.usado / u.total) * 100).toFixed(0) };
}
const P8: PeriodoComDuracao[] = [{ id: "m1", nome: "M1", inicio: "07:00", fim: "15:00", duracaoHoras: 8 }];
const P96: PeriodoComDuracao[] = ["m1", "m2", "m3"].map((id) => ({ id, nome: id, inicio: "00:00", fim: "01:36", duracaoHoras: 96 / 60 }));

describe("D5 — classificação do uso de capacidade (apresentação)", () => {
  it("1. exatamente 100% com números exatos: restante 0 → no limite, sem sobrecarga", () => {
    const { r, u, situacao, pctTela } = rodar([{ prod: produto("A", [{ id: "A-e1", metas: metas({ m1: 10 }) }]), quantidade: 50 }], P8, 40);
    expect(r.resultados[0].quantidadeAlocada).toBe(50);
    expect(u.restante).toBe(0);
    expect(pctTela).toBe("100");
    expect(situacao).toBe("no_limite");
  });

  it("2. resíduo de ponto flutuante (625 × 0,016 h em 10 h, restante −1,78e-15 h): no limite, não sobrecarga", () => {
    const { r, u, limite, situacao, excessoH } = rodar([{ prod: produto("B", [{ id: "B-e1", metas: metas({ m1: 100, m2: 100, m3: 100 }) }]), quantidade: 1000 }], P96, 10);
    expect(r.resultados[0].quantidadeAlocada).toBe(625); // motor igual: recupera a 625ª peça
    expect(u.restante).toBeLessThan(0);                    // o resíduo continua no dado do motor (não foi "limpo")
    expect(excessoH).toBeLessThan(1e-12);
    expect(limite).toBeCloseTo(TOLERANCIA_PECAS * (4.8 / 300), 20); // 1e-9 peça × 0,016 h/peça = 1,6e-11 h
    expect(excessoH).toBeLessThanOrEqual(limite);
    expect(situacao).toBe("no_limite");
  });

  it("2b. resíduos de ponto flutuante com vários itens: o limite soma as etapas de todos os itens alocados", () => {
    const b1 = produto("B1", [{ id: "B1-e1", metas: metas({ m1: 100, m2: 100, m3: 100 }) }]);
    const b2 = produto("B2", [{ id: "B2-e1", metas: metas({ m1: 100, m2: 100, m3: 100 }) }]);
    const { u, limite, situacao } = rodar([{ prod: b1, quantidade: 300 }, { prod: b2, quantidade: 1000 }], P96, 10);
    expect(u.restante).toBeLessThanOrEqual(0);
    expect(-u.restante).toBeLessThanOrEqual(limite);
    expect(limite).toBeCloseTo(2 * TOLERANCIA_PECAS * (4.8 / 300), 20);
    expect(situacao).toBe("no_limite");
  });

  it("3. sobrecarga efetiva do motor (duas etapas na mesma máquina, +0,8 h): sobrecarga", () => {
    const prod = produto("C", [{ id: "C-e1", metas: metas({ m1: 20 }) }, { id: "C-e2", metas: metas({ m1: 20 }) }]);
    const { excessoH, situacao, pctTela } = rodar([{ prod, quantidade: 51 }], P8, 40);
    expect(excessoH).toBeCloseTo(0.8, 10);
    expect(pctTela).toBe("102");
    expect(situacao).toBe("sobrecarga");
  });

  it("4. excesso real de 72 s que a tela arredonda para '100%': continua sobrecarga", () => {
    const prod = produto("D", [{ id: "D-e1", metas: metas({ m1: 800 }) }, { id: "D-e2", metas: metas({ m1: 800 }) }]);
    const { excessoH, situacao, pctTela } = rodar([{ prod, quantidade: 2001 }], P8, 40);
    expect(pctTela).toBe("100");
    expect(excessoH * 3600).toBeCloseTo(72, 6);
    expect(situacao).toBe("sobrecarga");
  });

  it("5. excesso real ABAIXO de 1 s (0,72 s): continua sobrecarga — ~10⁹ vezes acima do limite", () => {
    const prod = produto("E", [{ id: "E-e1", metas: metas({ m1: 80000 }) }, { id: "E-e2", metas: metas({ m1: 80000 }) }]);
    const { excessoH, limite, situacao } = rodar([{ prod, quantidade: 200001 }], P8, 40);
    expect(excessoH * 3600).toBeCloseTo(0.72, 6);
    expect(limite).toBeCloseTo(2 * TOLERANCIA_PECAS * 0.0001, 22); // 2 etapas de 1e-4 h/peça → 2e-13 h
    expect(excessoH / limite).toBeGreaterThan(1e8);
    expect(situacao).toBe("sobrecarga");
  });

  it("6. sobrecarga relevante (+16%): sobrecarga", () => {
    const prod = produto("F", [{ id: "F-e1", metas: metas({ m1: 10 }) }, { id: "F-e2", metas: metas({ m1: 10 }) }]);
    const { excessoH, situacao, pctTela } = rodar([{ prod, quantidade: 29 }], P8, 40);
    expect(pctTela).toBe("116");
    expect(excessoH).toBeCloseTo(6.4, 10);
    expect(situacao).toBe("sobrecarga");
  });

  it("folga: restante > 0", () => {
    const { situacao, u } = rodar([{ prod: produto("G", [{ id: "G-e1", metas: metas({ m1: 10 }) }]), quantidade: 10 }], P8, 40);
    expect(u.restante).toBeCloseTo(32, 10);
    expect(situacao).toBe("folga");
  });

  it("fronteira exata da classificação: excesso = limite é no limite; o próximo número acima é sobrecarga", () => {
    const limite = 1.6e-11;
    expect(classificarUsoOperacao({ restante: -limite }, limite)).toBe("no_limite");
    expect(classificarUsoOperacao({ restante: -(limite * (1 + 1e-15)) }, limite)).toBe("sobrecarga");
    expect(classificarUsoOperacao({ restante: -1e-30 }, 0)).toBe("sobrecarga"); // sem item alocado não há resíduo do motor a tolerar
    expect(classificarUsoOperacao({ restante: 0 }, 0)).toBe("no_limite");
  });

  it("item sem alocação ou sem produto não entra no limite", () => {
    const { r } = rodar([{ prod: produto("H", [{ id: "H-e1", metas: metas({ m1: 10 }) }]), quantidade: 0 }], P8, 40);
    expect(limiteResiduoArredondamento(r.resultados, P8)).toBe(0);
  });
});
