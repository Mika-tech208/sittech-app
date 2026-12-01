// GOLDEN MASTER — Previsão: andamento pelo APONTADO REAL (última etapa válida), produto encerrado,
// produção excedente, valores N/A (null) e histórico semanal. Comportamento ATUAL, sem correções.
import { usarFusoDaFabrica } from "./_ambiente"; // 1º import: fixa o fuso antes dos demais módulos
usarFusoDaFabrica(); // fuso por arquivo + devolução no afterAll (sem vazar para outros arquivos)
import { plano } from "./_ambiente";
import { describe, expect, it } from "vitest";
import { calcularApontadoReal, totalApontadoReal, type LinhaApontadoEtapa } from "@/features/previsao/apontadoReal";
import {
  calcularProdutosProgramados, calcularResumoProgramacaoPecas, calcularProdutosNaoPrevistos, comPossivelIndisponivel,
  calcularHistoricoSemanal, type ApontadoPorProduto,
} from "@/features/previsao/progressoSemana";
import { calcularProdutosProgramadosLegado, calcularResumoProgramacaoPecasLegado, calcularProdutosNaoPrevistosLegado } from "@/features/previsao/progressoLegado";
import { aplicarEncerramentosAosItens, lerEncerramentos, previstoOperacionalDoItem, previstoOriginalDoItem } from "@/features/previsao/encerramento";
import { metodologiaDaSemana } from "@/features/previsao/vigencia";
import type { Previsao, PrevisaoItem } from "@/types/domain";

const linha = (o: Partial<LinhaApontadoEtapa> & Pick<LinhaApontadoEtapa, "produtoId">): LinhaApontadoEtapa => ({
  etapaId: "e-final", operacaoId: "op-emb", quantidadeBoa: 0, nApontamentos: 1, etapaOrdem: 2, etapaOperacaoId: "op-emb",
  ultimaOrdem: 2, nNaUltimaOrdem: 1, ultimaOperacaoId: "op-emb", ...o,
});

// Linhas como a RPC obter_apontado_real_previsao_por_semana devolve (já agrupadas)
const LINHAS: LinhaApontadoEtapa[] = [
  // pA: etapa final coerente (conta) + etapas intermediárias (não contam)
  linha({ produtoId: "pA", quantidadeBoa: 18000, nApontamentos: 12 }),
  linha({ produtoId: "pA", etapaId: "e-ros", operacaoId: "op-ros", etapaOrdem: 0, etapaOperacaoId: "op-ros", quantidadeBoa: 25000, nApontamentos: 15 }),
  linha({ produtoId: "pA", etapaId: "e-par", operacaoId: "op-par", etapaOrdem: 1, etapaOperacaoId: "op-par", quantidadeBoa: 21000, nApontamentos: 14 }),
  // pA: roteiro alterado depois do lançamento — operação gravada = final, etapa hoje não é a final => ambíguo (não conta)
  linha({ produtoId: "pA", etapaId: "e-velha", operacaoId: "op-emb", etapaOrdem: 1, etapaOperacaoId: "op-par", quantidadeBoa: 700, nApontamentos: 1 }),
  // pB: excedente (apontado > previsto)
  linha({ produtoId: "pB", quantidadeBoa: 9500, nApontamentos: 6 }),
  // pC: empate na última ordem => ambíguo
  linha({ produtoId: "pC", quantidadeBoa: 400, nNaUltimaOrdem: 2, ultimaOperacaoId: null }),
  // pD: produto sem roteiro => nada conta
  linha({ produtoId: "pD", quantidadeBoa: 999, ultimaOrdem: null, etapaOrdem: null }),
  // pE: encerrado na semana (produziu 3.000 da meta original 10.000)
  linha({ produtoId: "pE", quantidadeBoa: 3000, nApontamentos: 2 }),
  // pZ: apontado mas fora da previsão (não previsto)
  linha({ produtoId: "pZ", quantidadeBoa: 120, nApontamentos: 1 }),
];

const it_ = (id: string, produtoId: string, quantidade: number, valorUnitario = 0.25): PrevisaoItem => ({
  id, produtoId, produtoNome: `Produto ${produtoId}`, valorUnitario, quantidade, maquinasPorEtapa: {},
});

const ITENS_BASE: PrevisaoItem[] = [
  it_("i-a1", "pA", 15000), it_("i-a2", "pA", 10000), // mesmo produto em dois itens: apontado distribuído em sequência
  it_("i-b", "pB", 8000, 0.4),
  it_("i-c", "pC", 2000, 1.1),
  it_("i-e", "pE", 0, 0.5), // banco zera a quantidade do encerrado
  it_("i-zero", "pF", 0, 2), // previsto 0 => % N/A
];
const ENCERRAMENTOS = lerEncerramentos([
  { produto_id: "pE", quantidade_original: 10000, adicional_original: 500, encerrado_em: "2026-12-01T15:00:00Z", motivo: "cliente cancelou" },
  { produto_id: "pB", quantidade_original: 1, adicional_original: 0, encerrado_em: "2026-11-30T12:00:00Z", motivo: null, reaberto_em: "2026-11-30T13:00:00Z" }, // reaberto: ignorado
]);
const ITENS = aplicarEncerramentosAosItens(ITENS_BASE, ENCERRAMENTOS);

// "Possível" vindo da capacidade (pA limitado; pB sem resultado => usa o previsto)
const RESULTADOS_CAP = [
  { itemId: "i-a1", produtoNome: "Produto pA", valorUnitario: 0.25, previsto: 15000, maximoPossivel: 12000, etapaLimitante: "Parafusar" },
  { itemId: "i-a2", produtoNome: "Produto pA", valorUnitario: 0.25, previsto: 10000, maximoPossivel: 8000, etapaLimitante: "Parafusar" },
  { itemId: "i-c", produtoNome: "Produto pC", valorUnitario: 1.1, previsto: 2000, maximoPossivel: 2000, etapaLimitante: null },
];

describe("golden: apontado real (última etapa válida)", () => {
  it("calcularApontadoReal + totalApontadoReal", () => {
    const mapa = calcularApontadoReal(LINHAS);
    expect({ mapa: plano(mapa), total: totalApontadoReal(ITENS.map((i) => i.produtoId), mapa) }).toMatchSnapshot();
  });
});

describe("golden: produtos programados (Previsto/Possível/Apontado/Falta/%/R$)", () => {
  const mapa = calcularApontadoReal(LINHAS) as ApontadoPorProduto;
  it("semana em vigência — com apontado, encerrado, excedente e previsto 0", () => {
    const produtos = calcularProdutosProgramados(ITENS, RESULTADOS_CAP, mapa);
    expect({
      metodologia: metodologiaDaSemana("2026-11-30"),
      itensComEncerramento: ITENS.map((i) => ({ id: i.id, encerrado: i.encerrado ?? null, original: previstoOriginalDoItem(i), operacional3000: previstoOperacionalDoItem(i, 3000), operacionalNull: previstoOperacionalDoItem(i, null) })),
      produtos,
      resumo: calcularResumoProgramacaoPecas(produtos),
      naoPrevistos: calcularProdutosNaoPrevistos(ITENS, mapa, new Map([["pZ", "Produto Z"]])),
    }).toMatchSnapshot();
  });
  it("apontado indisponível (carregando/erro) => null, nunca 0", () => {
    const produtos = calcularProdutosProgramados(ITENS, RESULTADOS_CAP, null);
    expect({ produtos, resumo: calcularResumoProgramacaoPecas(produtos), naoPrevistos: calcularProdutosNaoPrevistos(ITENS, null, new Map()) }).toMatchSnapshot();
  });
  it("produto com rotas alternativas => Possível indisponível (null)", () => {
    const produtos = comPossivelIndisponivel(calcularProdutosProgramados(ITENS, RESULTADOS_CAP, mapa), new Set(["pA"]));
    expect({ produtos: produtos.map((p) => ({ itemId: p.itemId, possivel: p.possivel })), resumo: calcularResumoProgramacaoPecas(produtos) }).toMatchSnapshot();
  });
});

describe("golden: metodologia legado (semanas < vigência) e histórico", () => {
  it("progresso legado com Realizado manual", () => {
    const realizado = new Map([["pA", 20000], ["pB", 9000]]);
    const produtos = calcularProdutosProgramadosLegado(ITENS_BASE, RESULTADOS_CAP, realizado, calcularApontadoReal(LINHAS));
    expect({
      metodologia: metodologiaDaSemana("2026-10-19"),
      produtos, resumo: calcularResumoProgramacaoPecasLegado(produtos),
      naoPrevistos: calcularProdutosNaoPrevistosLegado(ITENS_BASE, [it_("r-z", "pZ", 50)]),
    }).toMatchSnapshot();
  });
  it("calcularHistoricoSemanal: cada semana escolhe a própria metodologia", () => {
    const previsoes: Previsao[] = [
      { semanaInicio: "2026-10-19", itens: [it_("l1", "pA", 10000)], itensRealizados: [it_("lr1", "pA", 9000)], maquinasIndisponiveis: [] },
      { semanaInicio: "2026-11-23", itens: ITENS, itensRealizados: [], maquinasIndisponiveis: [] },
      { semanaInicio: "2026-11-30", itens: [it_("n1", "pB", 100)], itensRealizados: [], maquinasIndisponiveis: [] }, // sem apontado carregado => null
    ];
    const porSemana = new Map<string, ApontadoPorProduto>([["2026-11-23", calcularApontadoReal(LINHAS) as ApontadoPorProduto]]);
    expect(calcularHistoricoSemanal(previsoes, porSemana)).toMatchSnapshot();
  });
});
