// Fase 5b (refino): a formatação pt-BR NÃO muda valor. Para cada texto novo, desfazer só a pontuação (milhar ".", decimal ",",
// espaço antes de "h") devolve exatamente o texto antigo — inclusive arredondamento (toFixed) e sinal.
import { describe, expect, it } from "vitest";
import type { AlocacaoItemResultado, UsoPorOperacao } from "@/features/capacidade/types";
import {
  alocadoTexto, alocadoTextoBR, capacidadeNoLimite, emSobrecarga, excessoOperacao, fixoBR, horasExcessoFinas, horasBR, numeroBR, repontuar, situacaoAlocacao, situacaoAlocacaoBR,
  textoDetalheOperacao, textoDetalheOperacaoBR, textoUsoOperacao, textoUsoOperacaoBR,
} from "../apresentacao";

/** Inverso da formatação (mesmas regras R1–R3 do harness e2e-capacidade/comum.ts). */
const desformatar = (s: string) => s
  .replace(/(?<![\d.,])(\d{1,3}(?:\.\d{3})+)(?![\d])/g, (m) => m.replace(/\./g, ""))
  .replace(/(\d),(\d)/g, "$1.$2")
  .replace(/(\d) h(?![\p{L}])/gu, "$1h");

const r = (p: Partial<AlocacaoItemResultado>): AlocacaoItemResultado => ({
  produtoId: "p", produtoNome: "P", quantidade: 100, produto: null, lucroHora: 1, quantidadeAlocada: 100, deficit: 0, semFluxo: false, semProduto: false, gargalo: null, ...p,
});
const u = (p: Partial<UsoPorOperacao>): UsoPorOperacao => ({
  operacao: "Op", total: 34.87, restante: 10, usado: 24.87, numMaquinas: 1, maquinasIntegrais: 0, horasParcial: 24.87, restanteDiasPeriodos: { dias: 0, periodos: 0 }, ...p,
});

// gerador determinístico (sem Math.random) para cobrir muitos valores
function* numeros(): Generator<number> {
  let x = 12345;
  for (let i = 0; i < 4000; i++) {
    x = (x * 1103515245 + 12345) % 2147483648;
    const escala = [1, 10, 1000, 1e5, 1e7][i % 5];
    yield ((x / 2147483648) - 0.15) * escala;
  }
  yield* [0, -0, 0.05, 0.049999, 0.95, 999.95, 1000, 999999.96, -0.04, 123456789.125, 1e21, NaN, Infinity];
}

describe("repontuar / fixoBR / horasBR / numeroBR", () => {
  it("exemplos", () => {
    expect(fixoBR(34.87, 1)).toBe("34,9");
    expect(horasBR(34.87)).toBe("34,9 h");
    expect(numeroBR(20000)).toBe("20.000");
    expect(numeroBR(1234567.5)).toBe("1.234.567,5");
    expect(fixoBR(-1234.56, 0)).toBe("-1.235");
    expect(fixoBR(628.4, 0)).toBe("628");
    expect(repontuar("NaN")).toBe("NaN");
  });
  it("desfazer a pontuação devolve o texto do toFixed/String, para 4.000+ valores", () => {
    for (const n of numeros()) {
      for (const c of [0, 1]) expect(desformatar(fixoBR(n, c))).toBe(n.toFixed(c));
      if (Number.isFinite(n)) expect(desformatar(horasBR(n))).toBe(`${n.toFixed(1)}h`); // "NaN h" não é número: fica como está
      expect(desformatar(numeroBR(Math.floor(n)))).toBe(String(Math.floor(n)));
    }
  });
});

describe("textos da tela em pt-BR × textos antigos", () => {
  const RES = [
    r({}), r({ quantidade: 20000, deficit: 12000, quantidadeAlocada: 8000 }), r({ quantidade: 10000, deficit: 10000, quantidadeAlocada: 0 }),
    r({ semFluxo: true, deficit: 1000, quantidadeAlocada: 0 }), r({ semProduto: true, semFluxo: true, deficit: 5, quantidadeAlocada: 0 }),
    r({ deficit: 12000.4, quantidadeAlocada: 7999.6 }), r({ deficit: 0.2, quantidadeAlocada: 99.8 }), r({ deficit: -0.0001 }),
    r({ quantidade: 1234567, deficit: 1000000.2, quantidadeAlocada: 234566.8 }),
  ];
  it.each(RES.map((x, i) => [i, x] as const))("situação/alocado %i: mesmo tom e mesmo número", (_i, x) => {
    const n = situacaoAlocacaoBR(x), a = situacaoAlocacao(x);
    expect(n.tom).toBe(a.tom);
    expect(desformatar(n.texto)).toBe(a.texto);
    const nb = alocadoTextoBR(x), ab = alocadoTexto(x);
    expect(nb.tom).toBe(ab.tom);
    expect(desformatar(nb.texto)).toBe(ab.texto);
  });
  const USOS = [
    u({}), u({ usado: 58.13, restante: -23.26, maquinasIntegrais: 1, horasParcial: 23.26 }), u({ usado: 0, restante: 69.7, numMaquinas: 2, horasParcial: 0 }),
    u({ usado: 34.87, restante: 0, horasParcial: 34.87, numMaquinas: 2 }), u({ total: 0, usado: 0, restante: 0, numMaquinas: 1, horasParcial: 0 }),
    u({ usado: 0.005, restante: 34.86 }), u({ usado: 69.74, restante: 0.004, maquinasIntegrais: 2, horasParcial: 0.04, numMaquinas: 3 }),
    u({ total: 2443.6, usado: 1200.55, restante: 1243.05, numMaquinas: 28, maquinasIntegrais: 13, horasParcial: 66.4 }),
  ];
  it.each(USOS.map((x, i) => [i, x] as const))("uso/detalhe %i: mesmos números", (_i, x) => {
    const n = textoUsoOperacaoBR(x), a = textoUsoOperacao(x);
    expect(n.pct).toBe(a.pct);
    expect(desformatar(n.horas)).toBe(a.horas);
    expect(desformatar(textoDetalheOperacaoBR(x))).toBe(textoDetalheOperacao(x));
  });
});

describe("excesso escrito da sobrecarga (régua com teto de 125%)", () => {
  it("167%: +67% e as horas acima da capacidade (= -restante)", () => {
    const e = excessoOperacao(u({ total: 34.87, usado: 58.13, restante: -23.26 }))!;
    expect(e).toEqual({ pontos: "+67%", horas: "23,3 h", alemDoTeto: true, noLimite: false });
  });
  it("115%: dentro do teto da régua", () => {
    expect(excessoOperacao(u({ total: 87.2, usado: 100.2, restante: -13 }))!.alemDoTeto).toBe(false);
  });
  it("200% e 400%: o texto distingue o que a régua (cortada em 125%) não distingue", () => {
    const a = excessoOperacao(u({ total: 10, usado: 20, restante: -10 }))!, b = excessoOperacao(u({ total: 10, usado: 40, restante: -30 }))!;
    expect([a.pontos, b.pontos]).toEqual(["+100%", "+300%"]);
    expect([a.horas, b.horas]).toEqual(["10,0 h", "30,0 h"]);
    expect(a.alemDoTeto && b.alemDoTeto).toBe(true);
  });
  it("sem sobrecarga ou sem capacidade: nada", () => {
    expect(excessoOperacao(u({}))).toBeNull();
    expect(excessoOperacao(u({ total: 0, usado: 0, restante: -0.001 }))).toBeNull();
  });
  it("sobra negativa ínfima (#34, motor; Etiquetar 21/12 = -2^-49 h): no limite, 'menos de 1 s', nunca '0,0 h'", () => {
    const total = 34.866666666666667; // valores BRUTOS lidos da tela (docs fase5b/capacidade-refino.md §3.1)
    const e = excessoOperacao(u({ total, usado: total, restante: -(2 ** -49) }))!;
    expect(e).toEqual({ pontos: "+0%", horas: "menos de 1 s", alemDoTeto: false, noLimite: true });
    expect(e.horas).not.toContain("0,0 h");
  });
  it("excesso pequeno escrito com a precisão necessária; a partir de 0,05 h volta ao formato de sempre (1 casa)", () => {
    const h = (x: number) => excessoOperacao(u({ total: 34.9, usado: 34.9 + x, restante: -x }))!;
    expect([h(0.0003).horas, h(0.004).horas, h(0.005).horas, h(0.04).horas, h(0.0499).horas]).toEqual(["1 s", "14 s", "0,01 h", "0,04 h", "0,05 h"]);
    expect([0.0003, 0.004, 0.04, 0.0499].every((x) => h(x).noLimite)).toBe(true);
    expect(h(0.05)).toMatchObject({ horas: "0,1 h", noLimite: false });
    expect(h(1.24)).toMatchObject({ horas: "1,2 h", noLimite: false });
    expect(horasExcessoFinas(1e-15)).toBe("menos de 1 s");
  });
  it("critério de sobrecarga intacto: continua sendo restante < 0 (o do motor), mesmo no limite", () => {
    expect(emSobrecarga(u({ total: 10, usado: 10, restante: -(2 ** -49) }))).toBe(true);
    expect(emSobrecarga(u({ total: 10, usado: 10, restante: 0 }))).toBe(false);
  });
  it("D5: com o limite do resíduo do motor, -2^-49 h é 'no limite' (100%), e excesso real (0,72 s, 72 s) segue sobrecarga", () => {
    const limite = 1e-9 * 0.016; // TOLERANCIA_PECAS × tempo por peça
    const cheio = u({ total: 10, usado: 10, restante: -(2 ** -49) });
    expect(emSobrecarga(cheio, limite)).toBe(false);
    expect(capacidadeNoLimite(cheio, limite)).toBe(true);
    expect(excessoOperacao(cheio, limite)).toBeNull();
    expect(capacidadeNoLimite(u({ total: 10, usado: 10, restante: 0 }), limite)).toBe(true);
    expect(capacidadeNoLimite(u({ total: 10, usado: 0, restante: 10 }), limite)).toBe(false);
    for (const x of [0.0002, 0.02]) {
      const r = u({ total: 40, usado: 40 + x, restante: -x });
      expect(emSobrecarga(r, limite)).toBe(true);
      expect(capacidadeNoLimite(r, limite)).toBe(false);
      expect(excessoOperacao(r, limite)).not.toBeNull();
    }
  });
});
