// Fase 9 (04/12): no Histórico semanal, o "Previsto" de uma semana com produto ENCERRADO não pode mudar só porque o
// apontado real ainda está carregando ou a consulta falhou. Antes, sem o apontado, a linha mostrava o previsto operacional
// (quantidade após o encerramento) e, com o apontado, o previsto ORIGINAL — o mesmo dado aparecia com dois valores.
import { describe, it, expect } from "vitest";
import { calcularHistoricoSemanal } from "../progressoSemana";
import type { Previsao, PrevisaoItem } from "@/types/domain";

const item = (id: string, produtoId: string, qtd: number, preco = 1, encerrado?: PrevisaoItem["encerrado"]): PrevisaoItem =>
  ({ id, produtoId, produtoNome: produtoId, valorUnitario: preco, quantidade: qtd, ...(encerrado ? { encerrado } : {}) });
const previsao = (semanaInicio: string, itens: PrevisaoItem[]): Previsao => ({ semanaInicio, itens, itensRealizados: [], maquinasIndisponiveis: [] });
const ap = (m: Record<string, number>) => new Map(Object.entries(m).map(([k, v]) => [k, { apontadoReal: v, ambiguoPecas: 0 }]));

describe("Histórico semanal: Previsto independe do apontado real ter carregado", () => {
  // A: encerrado com 600 de 1.000 previstas (quantidade gravada = 600); B: normal, 500 × R$ 2
  const enc = { quantidadeOriginal: 1000, adicionalOriginal: 0, encerradoEm: "2026-11-05T12:00:00Z", motivo: null };
  const prev = [previsao("2026-11-02", [item("a", "A", 600, 3, enc), item("b", "B", 500, 2)]), previsao("2026-11-09", [item("c", "C", 100, 5)])];

  it("semana com produto encerrado: mesmo Previsto (original) com apontado, sem apontado (carregando/falha)", () => {
    const com = calcularHistoricoSemanal(prev, new Map([["2026-11-02", ap({ A: 600, B: 250 })], ["2026-11-09", ap({ C: 50 })]]));
    const sem = calcularHistoricoSemanal(prev, new Map());
    expect(com[0].previsto).toBe(1000 * 3 + 500 * 2); // original
    expect(sem[0].previsto).toBe(com[0].previsto);
    expect([sem[0].realizado, sem[0].pct]).toEqual([null, null]); // indisponível continua indisponível, nunca 0
  });

  it("semana sem encerramento: nada muda (mesmo Previsto do cálculo histórico, com ou sem apontado)", () => {
    const com = calcularHistoricoSemanal(prev, new Map([["2026-11-09", ap({ C: 50 })]]));
    const sem = calcularHistoricoSemanal(prev, new Map());
    expect(com[1]).toMatchObject({ previsto: 500, realizado: 250, pct: 50 });
    expect(sem[1]).toMatchObject({ previsto: 500, realizado: null, pct: null });
  });
});
