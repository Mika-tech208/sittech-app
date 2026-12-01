// GOLDEN MASTER — Produção Real: indicadores (produtividade/disponibilidade/performance/qualidade/OEE),
// economia, paradas (inclusive ocorrência que atravessa períodos), desvios (fila e severidade), funcionários,
// validação da previsão e composição da Visão Geral. Relógio fixo em 02/12/2026 10:47 (São Paulo).
import { usarFusoDaFabrica } from "./_ambiente"; // 1º import: fixa o fuso antes dos demais módulos
usarFusoDaFabrica(); // fuso por arquivo + devolução no afterAll (sem vazar para outros arquivos)
import { fixarRelogio, plano, soltarRelogio } from "./_ambiente";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  calcularResumoIndicadores, agruparPorDia, agruparPorMaquina, agruparPorProduto, agruparPorOperacao, agruparPorFuncionario,
  calcularParetoParadas, calcularPerformanceApontamento, calcularDisponibilidadeApontamento, calcularQualidadeApontamento,
  calcularOEEApontamento, calcularCapacidadePerdidaApontamento, calcularPerformanceAgregada,
} from "@/features/producao-real/indicadores/calculations";
import { calcularResumoEconomico, calcularEconomicoPorProduto, detectarPossivelRestricaoOperacional } from "@/features/producao-real/indicadores/economico";
import { formatarPercentualIndicador, formatarPecas, formatarMinutos, formatarBRLIndicador } from "@/features/producao-real/indicadores/format";
import {
  calcularResumoParadas, calcularParetoParadasPorMetrica, calcularRecorrenciaParadas, calcularComparativoTendenciaParadas,
  calcularSemProducaoResumo, agruparParadasPorOcorrencia, calcularImpactoEconomicoResumo, agruparParadasPorMaquina,
} from "@/features/producao-real/paradas/calculations";
import { gerarFilaDesvios } from "@/features/producao-real/desvios";
import { calcularJanelaOperacional, calcularJanelaEstrutural } from "@/features/producao-real/desvios/janelas";
import { gerarAnaliseFuncionarios } from "@/features/producao-real/funcionarios";
import { gerarValidacaoPrevisao } from "@/features/producao-real/validacao-previsao";
import { calcularTempoRestanteSemana } from "@/features/producao-real/validacao-previsao/tempoRestante";
import { gerarVisaoGeralProducaoReal, recortarUltimos14Dias } from "@/features/producao-real/visao-geral";
import { modelo } from "@/features/produto-canonico/__tests__/fixture";
import { DIAS_ATUAL, DIAS_REF, MAQUINAS, PERIODOS, PRODUTOS, gerarDados, previsaoSemanaAtual } from "./producaoRealFixture";

const D = gerarDados();
const daSemana = <T extends { data: string }>(xs: T[], dias: string[]) => xs.filter((x) => dias.includes(x.data));
let AGORA: Date;
beforeAll(() => { AGORA = fixarRelogio(); });
afterAll(() => soltarRelogio());

describe("golden: fixture", () => {
  it("volume e hash da fixture (garante que a entrada não mudou)", () => {
    expect({ apontamentos: D.apontamentos.length, paradas: D.paradas.length, trechos: D.trechos.length, primeiro: D.apontamentos[0], ultimo: D.apontamentos[D.apontamentos.length - 1] }).toMatchSnapshot();
  });
});

describe("golden: indicadores (OEE e componentes)", () => {
  it("por apontamento: amostra de 6 apontamentos (normal, parada, refugo alto, sem produção)", () => {
    const amostra = [D.apontamentos[0], D.apontamentos[3], ...D.apontamentos.filter((a) => a.status === "sem_producao").slice(0, 1), ...D.apontamentos.filter((a) => a.minutosParados >= 25).slice(0, 2), ...D.apontamentos.filter((a) => a.data === "2026-11-30" && a.maquinaId === "R2").slice(0, 1)];
    expect(amostra.map((a) => ({
      id: a.apontamentoId, performance: calcularPerformanceApontamento(a), disponibilidade: calcularDisponibilidadeApontamento(a),
      qualidade: calcularQualidadeApontamento(a), oee: calcularOEEApontamento(a), capacidadePerdida: calcularCapacidadePerdidaApontamento(a),
    }))).toMatchSnapshot();
  });
  it("resumo da semana atual × referência e performance agregada", () => {
    const atual = daSemana(D.apontamentos, DIAS_ATUAL), ref = daSemana(D.apontamentos, DIAS_REF);
    expect({
      atual: calcularResumoIndicadores(atual, daSemana(D.paradas, DIAS_ATUAL)),
      referencia: calcularResumoIndicadores(ref, daSemana(D.paradas, DIAS_REF)),
      performanceAgregadaAtual: calcularPerformanceAgregada(atual),
      vazio: calcularResumoIndicadores([], []),
    }).toMatchSnapshot();
  });
  it("agrupamentos (dia, máquina, produto, operação, funcionário) e Pareto", () => {
    const atual = daSemana(D.apontamentos, DIAS_ATUAL), pa = daSemana(D.paradas, DIAS_ATUAL);
    expect({
      porDia: agruparPorDia(atual, pa), porMaquina: agruparPorMaquina(atual, pa), porProduto: agruparPorProduto(atual, pa),
      porOperacao: agruparPorOperacao(atual, pa), porFuncionario: agruparPorFuncionario(atual, pa), pareto: calcularParetoParadas(pa),
    }).toMatchSnapshot();
  });
  it("textos formatados (separados dos números)", () => {
    expect({
      pct: [null, undefined, 0, 97.0249, 112.2222, 100].map(formatarPercentualIndicador),
      pecas: [null, 0, 1234.5, 93300].map(formatarPecas),
      minutos: [null, 0, 35.63, 90, 1500].map(formatarMinutos),
      brl: [null, 0, 0.1825, 1234.567, -12.5].map(formatarBRLIndicador),
    }).toMatchSnapshot();
  });
});

describe("golden: economia (custo, receita, margem, restrição)", () => {
  it("resumo econômico, econômico por produto, possível restrição e N/A para rotas alternativas", () => {
    const atual = daSemana(D.apontamentos, DIAS_ATUAL);
    const grupos = agruparPorProduto(atual, daSemana(D.paradas, DIAS_ATUAL));
    expect({
      resumo: calcularResumoEconomico(atual),
      porProduto: calcularEconomicoPorProduto(grupos, atual),
      porProdutoComRotasAlternativas: calcularEconomicoPorProduto(grupos, atual, new Set(["pA"])),
      restricaoPA: detectarPossivelRestricaoOperacional(atual.filter((a) => a.produtoId === "pA"), atual),
    }).toMatchSnapshot();
  });
});

describe("golden: paradas", () => {
  it("resumo, Pareto por métrica, recorrência, tendência, sem produção, impacto e por máquina", () => {
    const pa = daSemana(D.paradas, DIAS_ATUAL), ap = daSemana(D.apontamentos, DIAS_ATUAL);
    expect({
      resumo: calcularResumoParadas(pa, ap),
      pareto: Object.fromEntries((["minutos", "quantidade", "custo", "capacidade"] as const).map((m) => [m, calcularParetoParadasPorMetrica(pa, m)])),
      recorrencia: calcularRecorrenciaParadas(pa, ap),
      tendencia: calcularComparativoTendenciaParadas(pa, ap, daSemana(D.paradas, DIAS_REF), daSemana(D.apontamentos, DIAS_REF)),
      semProducao: calcularSemProducaoResumo(ap),
      impacto: calcularImpactoEconomicoResumo(pa),
      porMaquina: agruparParadasPorMaquina(pa, ap),
    }).toMatchSnapshot();
  });
  it("ocorrência que atravessa M1 -> M2 (sem apontamento, trecho estimado) -> M3 vira UM card", () => {
    const deOcorrencia = D.paradas.filter((p) => p.ocorrenciaId);
    expect(agruparParadasPorOcorrencia(deOcorrencia, D.trechos)).toMatchSnapshot();
  });
});

describe("golden: desvios (fila e severidade) e funcionários", () => {
  it("janelas operacional/estrutural no instante golden", () => {
    expect({ operacional: calcularJanelaOperacional(AGORA), estrutural: calcularJanelaEstrutural(AGORA) }).toMatchSnapshot();
  });
  it("gerarFilaDesvios — fila priorizada com severidade/confiança", () => {
    expect(gerarFilaDesvios(D.apontamentos, D.paradas, AGORA)).toMatchSnapshot();
  });
  it("gerarFilaDesvios — pA com rotas alternativas (sem 'possível restrição' para ele)", () => {
    const r = gerarFilaDesvios(D.apontamentos, D.paradas, AGORA, new Set(["pA"]));
    expect(r.incidentes.map((i) => ({ tipo: (i as { tipo?: string }).tipo, titulo: (i as { titulo?: string }).titulo, severidade: (i as { severidade?: string }).severidade }))).toMatchSnapshot();
  });
  it("gerarAnaliseFuncionarios", () => {
    expect(gerarAnaliseFuncionarios(D.apontamentos, D.paradas, AGORA)).toMatchSnapshot();
  });
});

describe("golden: validação da previsão", () => {
  const hist = () => recortarUltimos14Dias(D.apontamentos, AGORA);
  it("tempo restante da semana no instante golden", () => {
    expect(calcularTempoRestanteSemana(PERIODOS, "2026-11-30", 5, PERIODOS.reduce((s, p) => s + p.duracaoHoras, 0), AGORA)).toMatchSnapshot();
  });
  it("gerarValidacaoPrevisao — semana atual", () => {
    expect(plano(gerarValidacaoPrevisao(previsaoSemanaAtual(), PRODUTOS, MAQUINAS, PERIODOS, 5, hist(), recortarUltimos14Dias(D.paradas, AGORA), AGORA))).toMatchSnapshot();
  });
  it("gerarValidacaoPrevisao — máquina indisponível (R2) e previsão sem apontamentos", () => {
    const p = { ...previsaoSemanaAtual(), maquinasIndisponiveis: ["R2"] };
    expect({
      r2Indisponivel: plano(gerarValidacaoPrevisao(p, PRODUTOS, MAQUINAS, PERIODOS, 5, hist(), [], AGORA)),
      semApontamentos: plano(gerarValidacaoPrevisao(previsaoSemanaAtual(), PRODUTOS, MAQUINAS, PERIODOS, 5, [], [], AGORA)),
    }).toMatchSnapshot();
  });
  it("gerarValidacaoPrevisao — produto com rotas alternativas na semana (indisponível)", () => {
    const mod = { ...modelo(), produtoCanonicoId: "pA" };
    expect(plano(gerarValidacaoPrevisao(previsaoSemanaAtual(), PRODUTOS, MAQUINAS, PERIODOS, 5, hist(), [], AGORA, [mod]))).toMatchSnapshot();
  });
});

describe("golden: visão geral (composição)", () => {
  const ocorrencias = [{ id: "oc-aberta", maquinaId: "E1", maquinaNome: "Embaladora 1", motivoNome: "Quebra", descricao: "Correia", abertaEm: "2026-12-02T12:17:00.000Z" }];
  it("gerarVisaoGeralProducaoReal — semana atual com previsão e ocorrência aberta", () => {
    expect(plano(gerarVisaoGeralProducaoReal(D.apontamentos, D.paradas, previsaoSemanaAtual(), PRODUTOS, MAQUINAS, PERIODOS, 5, ocorrencias, AGORA))).toMatchSnapshot();
  });
  it("gerarVisaoGeralProducaoReal — sem previsão e sem dados", () => {
    expect({
      semPrevisao: plano(gerarVisaoGeralProducaoReal(D.apontamentos, D.paradas, null, PRODUTOS, MAQUINAS, PERIODOS, 5, [], AGORA)),
      vazio: plano(gerarVisaoGeralProducaoReal([], [], null, [], [], PERIODOS, 5, [], AGORA)),
    }).toMatchSnapshot();
  });
  it("gerarVisaoGeralProducaoReal — produto com rotas alternativas (N/A)", () => {
    const mod = { ...modelo(), produtoCanonicoId: "pA" };
    expect(plano(gerarVisaoGeralProducaoReal(D.apontamentos, D.paradas, previsaoSemanaAtual(), PRODUTOS, MAQUINAS, PERIODOS, 5, ocorrencias, AGORA, [mod]))).toMatchSnapshot();
  });
});
