// Fase 10 / D4 — receita ESTIMADA por peça = média ponderada dos preços CONGELADOS das peças BOAS da última etapa.
// Substitui o "primeiro registro devolvido pelo banco" (economico.ts antes de D4; ver fase9/FRENTE-F-CALCULOS.md, F1).
// Dados 100% sintéticos (nenhum preço real).
import { describe, it, expect } from "vitest";
import {
  calcularMargemProcessamento, calcularReceitaPorPecaEstimada, calcularCustoIndustrialAproximado, calcularResumoEconomico,
} from "@/features/producao-real/indicadores/economico";
import type { ApontamentoIndicador } from "@/features/producao-real/indicadores/calculations";

function ap(
  id: string, data: string, ultima: boolean, produzida: number, refugo: number, preco: number | null,
  extra: Partial<ApontamentoIndicador> = {},
): ApontamentoIndicador {
  return {
    apontamentoId: id, data, periodoId: "M1", periodoNome: "M1", status: "produzindo", motivoSemProducao: null,
    produtoId: "p1", produtoNome: "Produto sintético", maquinaId: "m", maquinaNome: "M", operacaoId: "o", operacaoNome: "O",
    funcionarioId: "f", funcionarioNome: "F", etapaId: ultima ? "e2" : "e1", etapaOrdem: ultima ? 2 : 1, isUltimaEtapa: ultima,
    quantidadeProduzida: produzida, quantidadeRefugo: refugo, metaPeriodoVigente: 100, duracaoPeriodoHorasVigente: 8, minutosParados: 0,
    custoHoraOperacaoVigente: 10, custoOperacionalPeriodoVigente: 100, custoUnitarioReferenciaPeriodoVigente: 1,
    produtoValorUnitario: preco, etapaMaquinasElegiveis: 1, ...extra,
  };
}

/** todas as permutações (n pequeno) — prova de que a ordem das linhas não muda nada */
function permutacoes<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs];
  return xs.flatMap((x, i) => permutacoes([...xs.slice(0, i), ...xs.slice(i + 1)]).map((r) => [x, ...r]));
}

// Mesmo cenário do teste da Fase 9: preço 10 até 15/11 e 12 depois (mudança DENTRO do período).
const semana = [
  ap("a1", "2026-11-13", false, 100, 0, 10), // intermediária, preço antigo
  ap("a2", "2026-11-14", true, 80, 5, 10),   // última etapa: 75 boas a 10
  ap("a3", "2026-11-17", true, 60, 10, 12),  // última etapa: 50 boas a 12
  ap("a4", "2026-11-18", false, 90, 0, 12),  // intermediária, preço novo
];

describe("D4 — média ponderada dos preços congelados (peças boas da última etapa)", () => {
  it("produto simples com preços diferentes no mesmo período: (75×10 + 50×12) / 125 = 10,8 e receita 1.350 exata", () => {
    const m = calcularMargemProcessamento(semana);
    expect(m.receitaPorPeca).toBeCloseTo(10.8, 12);
    expect(m.origemReceitaPorPeca).toBe("media_ponderada_ultima_etapa");
    expect(m.coberturaPrecoPct).toBe(100);
    expect(m.producaoBoaAcabada).toBe(125);
    expect(m.receitaProducaoAcabada).toBeCloseTo(1350, 9);
  });

  it("a ordem das linhas não muda nada (24 permutações dão o mesmo resultado)", () => {
    const ref = calcularMargemProcessamento(semana);
    for (const p of permutacoes(semana)) {
      const m = calcularMargemProcessamento(p);
      expect(m.receitaPorPeca).toBeCloseTo(ref.receitaPorPeca!, 12);
      expect(m.receitaProducaoAcabada).toBeCloseTo(ref.receitaProducaoAcabada!, 9);
      expect(m.margemTotalAproximada).toBeCloseTo(ref.margemTotalAproximada!, 9);
      expect(m.margemPorHora).toBeCloseTo(ref.margemPorHora!, 12);
    }
  });

  it("etapa intermediária nunca entra no preço (mesmo que seja a primeira linha)", () => {
    const m = calcularMargemProcessamento([ap("x1", "2026-11-18", false, 500, 0, 99), ap("x2", "2026-11-14", true, 10, 0, 10)]);
    expect(m.receitaPorPeca).toBe(10);
  });

  it("refugo: pesa só as peças BOAS (produzida − refugo); linha só de refugo não pesa", () => {
    const m = calcularMargemProcessamento([
      ap("r1", "2026-11-14", true, 100, 90, 10), // 10 boas a 10
      ap("r2", "2026-11-15", true, 30, 0, 20),   // 30 boas a 20
      ap("r3", "2026-11-16", true, 50, 50, 1000), // 0 boas: não pesa
    ]);
    expect(m.receitaPorPeca).toBeCloseTo((10 * 10 + 30 * 20) / 40, 12); // 17,5
    expect(m.producaoBoaAcabada).toBe(40);
    expect(m.receitaProducaoAcabada).toBeCloseTo(700, 9);
  });

  it("quantidades zeradas na última etapa não pesam nem dividem por zero", () => {
    const m = calcularMargemProcessamento([ap("z1", "2026-11-14", true, 0, 0, 50), ap("z2", "2026-11-15", true, 20, 0, 10)]);
    expect(m.receitaPorPeca).toBe(10);
    expect(m.coberturaPrecoPct).toBe(100);
  });

  it("várias operações e rotas alternativas (produto único): só as linhas marcadas como última etapa (FINAL) entram, de qualquer máquina", () => {
    const rotaA = ap("u1", "2026-11-14", true, 40, 0, 7, { maquinaId: "m8", etapaId: "final", etapaOrdem: 4 });
    const rotaB = ap("u2", "2026-11-14", true, 60, 0, 7.5, { maquinaId: "etiq", etapaId: "final", etapaOrdem: 4 });
    const rosca = ap("u3", "2026-11-13", false, 200, 0, 9, { etapaId: "rosca", etapaOrdem: 1 });
    const parafusar = ap("u4", "2026-11-13", false, 150, 0, 9, { etapaId: "paraf", etapaOrdem: 2 });
    const m = calcularMargemProcessamento([rosca, parafusar, rotaA, rotaB]);
    expect(m.receitaPorPeca).toBeCloseTo((40 * 7 + 60 * 7.5) / 100, 12); // 7,3
    expect(m.producaoBoaAcabada).toBe(100);
  });

  it("snapshot ausente (preço null) em parte das peças acabadas: sai da média e a cobertura cai", () => {
    const m = calcularMargemProcessamento([ap("n1", "2026-11-14", true, 25, 0, null), ap("n2", "2026-11-15", true, 75, 0, 12)]);
    expect(m.receitaPorPeca).toBe(12);
    expect(m.coberturaPrecoPct).toBe(75);
  });

  it("snapshot ausente em TODAS as peças acabadas: indisponível (null), nunca preço de etapa intermediária", () => {
    const m = calcularMargemProcessamento([ap("n1", "2026-11-14", true, 10, 0, null), ap("n2", "2026-11-13", false, 10, 0, 12)]);
    expect(m.receitaPorPeca).toBeNull();
    expect(m.origemReceitaPorPeca).toBe("indisponivel");
    expect(m.coberturaPrecoPct).toBe(0);
    expect(m.receitaProducaoAcabada).toBeNull();
    expect(m.margemPct).toBeNull();
  });

  it("preço oculto (V15, todas as linhas null): continua null/indisponível", () => {
    const m = calcularMargemProcessamento(semana.map((x) => ({ ...x, produtoValorUnitario: null })));
    expect(m.receitaPorPeca).toBeNull();
    expect(m.receitaProducaoAcabada).toBeNull();
  });

  it("sem produção acabada: receita 0 (fato) e receita por peça = ÚLTIMO preço congelado (maior data, período, id), em qualquer ordem", () => {
    const linhas = [
      ap("b", "2026-11-18", false, 90, 0, 12, { periodoId: "M1" }),
      ap("a", "2026-11-13", false, 100, 0, 10),
      ap("c", "2026-11-18", false, 90, 0, 13, { periodoId: "T1" }), // mesma data, período posterior
    ];
    for (const p of permutacoes(linhas)) {
      const m = calcularMargemProcessamento(p);
      expect(m.receitaPorPeca).toBe(13);
      expect(m.origemReceitaPorPeca).toBe("ultimo_preco_congelado");
      expect(m.coberturaPrecoPct).toBeNull();
      expect(m.receitaProducaoAcabada).toBe(0);
      expect(m.margemPorPecaAcabada).toBeNull();
    }
  });

  it("sem produção acabada e empate de data e período: desempata pelo maior id (determinístico)", () => {
    const linhas = [ap("id-1", "2026-11-18", false, 1, 0, 10), ap("id-2", "2026-11-18", false, 1, 0, 11)];
    expect(calcularReceitaPorPecaEstimada(linhas).receitaPorPeca).toBe(11);
    expect(calcularReceitaPorPecaEstimada([...linhas].reverse()).receitaPorPeca).toBe(11);
  });

  it("sem_producao nunca entra", () => {
    const sp = { ...ap("s", "2026-11-19", true, 999, 0, 500), status: "sem_producao" as const };
    expect(calcularMargemProcessamento([sp, ...semana]).receitaPorPeca).toBeCloseTo(10.8, 12);
  });

  it("registros históricos: o preço é o congelado na linha — um preço atual diferente não aparece em lugar nenhum", () => {
    // O cálculo só lê produtoValorUnitario de cada linha (snapshot). Não há parâmetro de "preço atual".
    const antigos = [ap("h1", "2026-09-10", true, 100, 0, 5), ap("h2", "2026-10-10", true, 100, 0, 6)];
    const copia = JSON.parse(JSON.stringify(antigos));
    const m = calcularMargemProcessamento(antigos);
    expect(m.receitaPorPeca).toBeCloseTo(5.5, 12);
    expect(antigos).toEqual(copia); // não modifica os registros
  });

  it("a fórmula só muda na receita por peça: custo industrial, resumo, produção acabada e horas idênticos", () => {
    const m = calcularMargemProcessamento(semana);
    const ci = calcularCustoIndustrialAproximado(semana);
    expect(m.custoIndustrialTotal).toBe(ci.custoIndustrialTotal);
    expect(m.custoIndustrialPorPecaAcabada).toBe(ci.custoIndustrialPorPecaAcabada);
    expect(m.producaoBoaAcabada).toBe(ci.producaoBoaAcabada);
    expect(m.horasConsumidasTotais).toBe(32);
    // derivados seguem as mesmas fórmulas de antes, só com a nova receita por peça
    expect(m.margemPorPecaAcabada).toBeCloseTo(m.receitaPorPeca! - ci.custoIndustrialPorPecaAcabada!, 12);
    expect(m.receitaProducaoAcabada).toBeCloseTo(m.producaoBoaAcabada * m.receitaPorPeca!, 9);
    expect(m.margemTotalAproximada).toBeCloseTo(m.receitaProducaoAcabada! - ci.custoIndustrialTotal!, 9);
    expect(calcularResumoEconomico(semana)).toEqual(calcularResumoEconomico(semana.map((x) => ({ ...x, produtoValorUnitario: 1 }))));
  });

  it("com um único preço no período o resultado é o mesmo de antes (casos sem mudança de preço não mudam)", () => {
    const unico = semana.map((x) => ({ ...x, produtoValorUnitario: 10 }));
    const m = calcularMargemProcessamento(unico);
    expect(m.receitaPorPeca).toBe(10); // antes: primeiro preço = 10
    expect(m.receitaProducaoAcabada).toBe(1250);
    // preço "difícil" em ponto flutuante: (3×0,1 + 7×0,1)/10 daria 0,10000000000000002; com preço único devolve 0,1 exato
    expect(calcularReceitaPorPecaEstimada([ap("f1", "2026-11-14", true, 3, 0, 0.1), ap("f2", "2026-11-15", true, 7, 0, 0.1)]).receitaPorPeca).toBe(0.1);
  });
});
