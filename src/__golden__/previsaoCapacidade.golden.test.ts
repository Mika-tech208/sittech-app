// GOLDEN MASTER — Previsão semanal: capacidade (Possível), atingibilidade, gargalos, uso por máquina,
// alocação sugerida e "Ajustar para capacidade". Registra o comportamento ATUAL (não corrige nada).
import { usarFusoDaFabrica } from "./_ambiente"; // 1º import: fixa o fuso antes dos demais módulos
usarFusoDaFabrica(); // fuso por arquivo + devolução no afterAll (sem vazar para outros arquivos)
import { describe, expect, it } from "vitest";
import {
  calcularAnaliseCapacidadeSemanal, calcularCapacidadeMaximaSemana, calcularUsoPorMaquina, calcularViabilidadeItem,
  calcularCapacidadeMaximaProduto, calcularAlocacaoSemanal, calcularItensSemanaAgregados, calcularCapacidadeInicialPorMaquina,
  calcularObservacoesSetup, calcularFuncionariosNecessarios, calcularFuncionariosTotalSemana, calcularHorasPorMaquina,
  calcularHistoricoSemanas, tempoPorPecaEtapa, encontrarSelecoesInvalidas,
} from "@/features/capacidade/calculations";
import { calcularResumoSemana } from "@/features/capacidade/selectors";
import { resolverDiasProdutivos, resolverEquipeProdutiva, resumirEquipe, diasProdutivosPadrao } from "@/features/capacidade/diasEEquipe";
import {
  calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, calcularHorasPorMaquinaSemana,
} from "@/lib/calculations/periodos";
import { calcularMargemProduto } from "@/features/custo-hora/calculations";
import type { Maquina, PeriodoComDuracao, Previsao, PrevisaoItem, Produto, RoteiroEtapaMetas } from "@/types/domain";

// ---- entradas fixas (espelham a fábrica: 6 períodos reais M1..T3) ----
const PERIODOS_BRUTOS = [
  { id: "m1", nome: "M1", inicio: "07:12", fim: "08:48" },
  { id: "m2", nome: "M2", inicio: "08:48", fim: "10:24" },
  { id: "m3", nome: "M3", inicio: "10:24", fim: "11:55" },
  { id: "t1", nome: "T1", inicio: "13:00", fim: "14:20" },
  { id: "t2", nome: "T2", inicio: "14:20", fim: "15:40" },
  { id: "t3", nome: "T3", inicio: "15:40", fim: "17:00" },
];
const PERIODOS: PeriodoComDuracao[] = calcularPeriodosComDuracao(PERIODOS_BRUTOS as never);
const VALIDOS = filtrarPeriodosValidos(PERIODOS);
const HORAS_DIA = calcularHorasPorDia(VALIDOS);
const DURACAO_MEDIA = calcularDuracaoMediaPeriodo(VALIDOS, HORAS_DIA);
const DIAS = 5;
const H_SEMANA = calcularHorasPorMaquinaSemana(HORAS_DIA, DIAS);

const metas = (manha: number, tarde: number): RoteiroEtapaMetas => ({ m1: manha, m2: manha, m3: manha, t1: tarde, t2: tarde, t3: tarde });

const MAQUINAS: Maquina[] = [
  { id: "R1", nome: "Rosqueadeira 1", operacao: "Rosquear", ativo: true },
  { id: "R2", nome: "Rosqueadeira 2", operacao: "Rosquear", ativo: true },
  { id: "P1", nome: "Parafusadeira 1", operacao: "Parafusar", ativo: true },
  { id: "E1", nome: "Embaladora 1", operacao: "Embalar", ativo: true },
  { id: "X9", nome: "Máquina inativa", operacao: "Embalar", ativo: false },
];

const PRODUTOS: Produto[] = [
  {
    id: "pA", nome: "Conector A", referencia: "A", valorUnitario: 0.25, ativo: true, prioridade: "alta",
    roteiro: [
      { id: "pA-ros", operacao: "Rosquear", metas: metas(2000, 1600), maquinasIds: ["R1", "R2"] },
      { id: "pA-par", operacao: "Parafusar", metas: metas(1500, 1200), maquinasIds: ["P1"] },
      { id: "pA-emb", operacao: "Embalar", metas: metas(5000, 4500), maquinasIds: ["E1"] },
    ],
  },
  {
    id: "pB", nome: "Niple B", referencia: "B", valorUnitario: 0.4, ativo: true, prioridade: "media",
    roteiro: [
      { id: "pB-ros", operacao: "Rosquear", metas: metas(1200, 1000), maquinasIds: ["R2"] },
      { id: "pB-emb", operacao: "Embalar", metas: metas(4000, 3500), maquinasIds: ["E1"] },
    ],
  },
  { id: "pSemRoteiro", nome: "Produto sem roteiro", referencia: "S", valorUnitario: 1, ativo: true, prioridade: "baixa", roteiro: [] },
] as Produto[];

const item = (id: string, produtoId: string, quantidade: number, maquinasPorEtapa: Record<string, string[]>): PrevisaoItem => {
  const p = PRODUTOS.find((x) => x.id === produtoId)!;
  return { id, produtoId, produtoNome: p.nome, valorUnitario: p.valorUnitario, quantidade, maquinasPorEtapa };
};

// Cenários (entrada resumida no doc golden-master.md)
const CENARIOS: Record<string, PrevisaoItem[]> = {
  "normal (cabe com folga)": [
    item("i1", "pA", 20000, { "pA-ros": ["R1", "R2"], "pA-par": ["P1"], "pA-emb": ["E1"] }),
    item("i2", "pB", 8000, { "pB-ros": ["R2"], "pB-emb": ["E1"] }),
  ],
  "gargalo na Parafusadeira (130%+)": [
    item("i1", "pA", 60000, { "pA-ros": ["R1", "R2"], "pA-par": ["P1"], "pA-emb": ["E1"] }),
    item("i2", "pB", 8000, { "pB-ros": ["R2"], "pB-emb": ["E1"] }),
  ],
  "máquina compartilhada disputada (R2)": [
    item("i1", "pA", 45000, { "pA-ros": ["R2"], "pA-par": ["P1"], "pA-emb": ["E1"] }),
    item("i2", "pB", 30000, { "pB-ros": ["R2"], "pB-emb": ["E1"] }),
  ],
  "etapa sem máquina selecionada + produto sem roteiro": [
    item("i1", "pA", 10000, { "pA-ros": [], "pA-par": ["P1"], "pA-emb": ["E1"] }),
    item("i3", "pSemRoteiro", 500, {}),
  ],
  "mesmo produto em dois itens": [
    item("i1", "pA", 15000, { "pA-ros": ["R1"], "pA-par": ["P1"], "pA-emb": ["E1"] }),
    item("i1b", "pA", 15000, { "pA-ros": ["R2"], "pA-par": ["P1"], "pA-emb": ["E1"] }),
  ],
  "sem itens": [],
};

const CUSTO_HORA_OP = { Rosquear: 22, Parafusar: 20, Embalar: 16 };
const CUSTO_HORA_EMPRESA = 19;
const getLucroHora = (p: Produto) => calcularMargemProduto(p, CUSTO_HORA_OP, CUSTO_HORA_EMPRESA, PERIODOS).lucroHora;

/** Alocação sem o objeto `produto` embutido (cadastro já congelado acima) — só os números da alocação. */
function semProduto<T extends { resultados: { produto: unknown }[] }>(a: T) {
  return { ...a, resultados: a.resultados.map(({ produto: _p, ...r }) => r) };
}

/** Réplica EXATA da regra da tela (PrevisaoSemanalPage.aplicarAjusteCapacidade): quantidade := maximoPossivel do item. */
function ajustarParaCapacidade(itens: PrevisaoItem[], resultados: { itemId: string; maximoPossivel: number }[]): PrevisaoItem[] {
  return itens.map((it) => {
    const r = resultados.find((x) => x.itemId === it.id);
    return r ? { ...it, quantidade: r.maximoPossivel } : it;
  });
}

describe("golden: parâmetros de tempo derivados dos períodos", () => {
  it("períodos, horas/dia, duração média, horas/máquina/semana e tempo por peça", () => {
    expect({
      periodos: PERIODOS, horasPorDia: HORAS_DIA, duracaoMediaPeriodo: DURACAO_MEDIA, horasPorMaquinaSemana: H_SEMANA,
      tempoPorPeca: Object.fromEntries(PRODUTOS.flatMap((p) => p.roteiro.map((e) => [e.id, tempoPorPecaEtapa(e, PERIODOS)]))),
    }).toMatchSnapshot();
  });
});

describe("golden: Previsão × capacidade por cenário", () => {
  Object.entries(CENARIOS).forEach(([nome, itens]) => {
    it(nome, () => {
      const analise = calcularAnaliseCapacidadeSemanal(itens, PRODUTOS, MAQUINAS, PERIODOS, H_SEMANA);
      const capacidade = calcularCapacidadeMaximaSemana(itens, PRODUTOS, MAQUINAS, PERIODOS, H_SEMANA);
      const agregados = calcularItensSemanaAgregados(itens);
      const capInicial = calcularCapacidadeInicialPorMaquina(MAQUINAS, [], H_SEMANA);
      const alocacao = calcularAlocacaoSemanal(agregados, itens, PRODUTOS, capInicial, PERIODOS, MAQUINAS, ["Rosquear", "Parafusar", "Embalar"], H_SEMANA, DURACAO_MEDIA, getLucroHora);
      const ajustados = ajustarParaCapacidade(itens, capacidade.resultadosPorItem);
      expect({
        horasPorMaquina: calcularHorasPorMaquina(itens, PRODUTOS, PERIODOS, H_SEMANA),
        analise, // atingibilidade (atingivel), gargalos, maquinaMaisCarregada, % sem teto
        capacidadeMaxima: capacidade, // "Possível" por item (maximoPossivel), R$ máximo, máquina limitante
        usoPorMaquina: calcularUsoPorMaquina(analise, DURACAO_MEDIA),
        viabilidadePorItem: itens.map((it) => ({ itemId: it.id, ...calcularViabilidadeItem(it, PRODUTOS, PERIODOS, H_SEMANA) })),
        capacidadeMaximaProduto: itens.map((it) => ({ itemId: it.id, ...calcularCapacidadeMaximaProduto(it.produtoId, it.maquinasPorEtapa, PRODUTOS, PERIODOS, H_SEMANA) })),
        alocacaoSugerida: semProduto(alocacao),
        observacoesSetup: calcularObservacoesSetup(analise, PRODUTOS, getLucroHora),
        funcionarios: { porItem: itens.map((it) => calcularFuncionariosNecessarios(it)), totalSemana: calcularFuncionariosTotalSemana(itens) },
        ajusteParaCapacidade: {
          quantidades: ajustados.map((it) => ({ itemId: it.id, antes: itens.find((x) => x.id === it.id)!.quantidade, depois: it.quantidade })),
          reanaliseAtingivel: calcularAnaliseCapacidadeSemanal(ajustados, PRODUTOS, MAQUINAS, PERIODOS, H_SEMANA).atingivel,
        },
      }).toMatchSnapshot();
    });
  });

  it("máquina indisponível na Previsão reduz a capacidade inicial da alocação (R2 fora)", () => {
    const itens = CENARIOS["máquina compartilhada disputada (R2)"];
    const capInicial = calcularCapacidadeInicialPorMaquina(MAQUINAS, ["R2"], H_SEMANA);
    const alocacao = calcularAlocacaoSemanal(calcularItensSemanaAgregados(itens), itens, PRODUTOS, capInicial, PERIODOS, MAQUINAS, ["Rosquear", "Parafusar", "Embalar"], H_SEMANA, DURACAO_MEDIA, getLucroHora);
    expect({ capInicial, alocacao: semProduto(alocacao) }).toMatchSnapshot();
  });

  it("seleções inválidas (máquina fora da operação/inativa)", () => {
    const it1 = item("i1", "pA", 100, { "pA-ros": ["R1", "P1"], "pA-par": ["P1"], "pA-emb": ["X9"] });
    expect(encontrarSelecoesInvalidas(it1.maquinasPorEtapa, PRODUTOS[0].roteiro, MAQUINAS)).toMatchSnapshot();
  });
});

describe("golden: resumo e histórico da semana (metodologia Realizado manual)", () => {
  const previsoes: Previsao[] = [
    { semanaInicio: "2026-11-23", itens: [item("h1", "pA", 30000, {}), item("h2", "pB", 5000, {})], itensRealizados: [item("r1", "pA", 27000, {}), item("r2", "pB", 6000, {})], maquinasIndisponiveis: [] },
    { semanaInicio: "2026-11-16", itens: [item("h3", "pA", 10000, {})], itensRealizados: [], maquinasIndisponiveis: [] },
    { semanaInicio: "2026-11-09", itens: [], itensRealizados: [], maquinasIndisponiveis: [] },
  ];
  it("calcularResumoSemana + calcularHistoricoSemanas", () => {
    expect({ resumo: calcularResumoSemana(previsoes[0]), historico: calcularHistoricoSemanas(previsoes) }).toMatchSnapshot();
  });
  it("dias produtivos e equipe produtiva (semana 30/11)", () => {
    const dias = resolverDiasProdutivos({ semanaInicio: "2026-11-30", diasProdutivos: undefined }, DIAS);
    const equipe = resolverEquipeProdutiva({ equipeSemana: undefined }, [
      { id: "f1", nome: "Ana", operacao: "Rosquear", ativo: true, salarioBase: 2000, custos: [] },
      { id: "f2", nome: "Beto", operacao: "Embalar", ativo: true, salarioBase: 2000, custos: [] },
      { id: "f3", nome: "Caio", operacao: "Embalar", ativo: false, salarioBase: 2000, custos: [] },
    ] as never);
    expect({ padrao: diasProdutivosPadrao("2026-11-30", DIAS), dias, equipe, resumo: resumirEquipe(equipe) }).toMatchSnapshot();
  });
});
