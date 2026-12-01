// GOLDEN MASTER — custo/hora, custo, margem e lucro/hora por produto e POR ROTA (produto canônico),
// capacidade do produto único, divisão da demanda entre rotas e o sentinela "indicador indisponível".
import { usarFusoDaFabrica } from "./_ambiente"; // 1º import: fixa o fuso antes dos demais módulos
usarFusoDaFabrica(); // fuso por arquivo + devolução no afterAll (sem vazar para outros arquivos)
import { describe, expect, it } from "vitest";
import {
  calcularCustoHoraEOperacoes, calcularIndicadoresProducao, calcularMargemProduto, calcularMetaFaturamento, calcularCustoMensalFuncionario,
} from "@/features/custo-hora/calculations";
import { ordenarProdutosPorLucroHora, analisarIntegridadeRoteiro } from "@/features/produtos/calculations";
import { margemPorRota, roteiroDaRota } from "@/features/produto-canonico/margemRotas";
import { capacidadeProdutoUnico, viabilidadeItemComRotas } from "@/features/produto-canonico/capacidadeRotas";
import { dividirDemandaPorCapacidade, itensParaAnalise } from "@/features/produto-canonico/desdobrarPrevisao";
import { divisaoEntreRotas, saidasDasRotas } from "@/features/produto-canonico/divisaoRotas";
import { indicadorOuIndisponivel, idsComRotasAlternativas, modeloTemRotasAlternativas, INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import { producaoFinalBoa, demandaRestante, problemasDoModelo, rotaDaMaquina } from "@/features/produto-canonico/mapeamento";
import { calcularCapacidadeMaximaSemana, calcularHorasPorMaquina } from "@/features/capacidade/calculations";
import { C, CAN, MAQ, modelo } from "@/features/produto-canonico/__tests__/fixture";
import type { FixedCost, Funcionario, Maquina, PeriodoComDuracao, PrevisaoItem, Produto } from "@/types/domain";

// Períodos reais (mesmos dos testes de produto canônico)
const PER = [["m1", 1.6], ["m2", 1.6], ["m3", 91 / 60], ["t1", 80 / 60], ["t2", 80 / 60], ["t3", 80 / 60]]
  .map(([id, h]) => ({ id, nome: String(id).toUpperCase(), duracaoHoras: h })) as unknown as PeriodoComDuracao[];
const m = (a: number, b: number) => ({ m1: a, m2: a, m3: a, t1: b, t2: b, t3: b });
const H = 34; // horas por máquina na semana

const FUNCIONARIOS: Funcionario[] = [
  { id: "f1", nome: "Ana", operacao: "Rosquear", ativo: true, salarioBase: 2100, custos: [{ id: "c1", descricao: "VT", valor: 220 }, { id: "c2", descricao: "VR", valor: 480 }] },
  { id: "f2", nome: "Beto", operacao: "Rosquear", ativo: true, salarioBase: 2300, custos: [] },
  { id: "f3", nome: "Caio", operacao: "Parafusar", ativo: true, salarioBase: 2000, custos: [{ id: "c3", descricao: "INSS", valor: 400 }] },
  { id: "f4", nome: "Dani", operacao: "Etiquetar", ativo: true, salarioBase: 1900, custos: [] },
  { id: "f5", nome: "Edu", operacao: "Embalar", ativo: true, salarioBase: 1800, custos: [] },
  { id: "f6", nome: "Fabi", operacao: "Rosquear + Parafusar", ativo: false, salarioBase: 2500, custos: [] }, // inativo: operação sem ativo cai no custo/hora empresa
] as Funcionario[];
const FIXOS: FixedCost[] = [
  { id: "x1", descricao: "Aluguel", valor: 6000, ativo: true },
  { id: "x2", descricao: "Energia", valor: 2500, ativo: true },
  { id: "x3", descricao: "Antigo", valor: 999, ativo: false },
] as FixedCost[];

const PRODUTO_CAN: Produto = {
  id: CAN, nome: 'Conector 3/4" (Final)', referencia: "", valorUnitario: 0.1825, ativo: true, prioridade: "media",
  roteiro: [
    { id: C.m8, operacao: "Rosquear + Parafusar", metas: m(1275, 1100), maquinasIds: [] }, { id: C.ros, operacao: "Rosquear", metas: m(2000, 1600), maquinasIds: [] },
    { id: C.par, operacao: "Parafusar", metas: m(1500, 1200), maquinasIds: [] }, { id: C.eti, operacao: "Etiquetar", metas: m(3500, 3000), maquinasIds: [] },
    { id: C.emb, operacao: "Embalar", metas: m(5000, 4500), maquinasIds: [] },
  ],
} as Produto;
const PRODUTO_LINEAR: Produto = {
  id: "pL", nome: "Niple linear", referencia: "NL", valorUnitario: 0.3, ativo: true, prioridade: "media",
  roteiro: [
    { id: "pL-ros", operacao: "Rosquear", metas: m(1800, 1500), maquinasIds: [MAQ.r3] },
    { id: "pL-emb", operacao: "Embalar", metas: m(4000, 3600), maquinasIds: [MAQ.em17] },
  ],
} as Produto;
const PRODUTO_PREJUIZO: Produto = { id: "pP", nome: "Item com prejuízo", referencia: "", valorUnitario: 0.01, ativo: true, prioridade: "baixa", roteiro: [{ id: "pP-e", operacao: "Parafusar", metas: m(100, 100), maquinasIds: [] }] } as Produto;
const PRODUTO_SEM_ROTEIRO: Produto = { id: "pS", nome: "Sem roteiro", referencia: "", valorUnitario: 5, ativo: true, prioridade: "baixa", roteiro: [] } as Produto;
const PRODUTO_VALOR_ZERO: Produto = { ...PRODUTO_LINEAR, id: "pZ", nome: "Valor zero", valorUnitario: 0 } as Produto;

const SEL = { [C.ros]: [MAQ.r3], [C.par]: [MAQ.p9], [C.m8]: [MAQ.m8], [C.eti]: [MAQ.et15], [C.emb]: [MAQ.em17] };

describe("golden: custo/hora da empresa e por operação", () => {
  it("calcularCustoHoraEOperacoes (220h/mês: 8,8h × 25 dias) + meta de faturamento", () => {
    const r = calcularCustoHoraEOperacoes(FUNCIONARIOS, FIXOS, 8.8, 25);
    expect({
      custoMensalPorFuncionario: FUNCIONARIOS.map((f) => [f.id, calcularCustoMensalFuncionario(f)]),
      ...r,
      metaFaturamento20: calcularMetaFaturamento(r.totalFixo + r.totalCustoFuncionariosAtivos, 20),
      metaFaturamentoInvalida: calcularMetaFaturamento(r.totalFixo + r.totalCustoFuncionariosAtivos, 95),
    }).toMatchSnapshot();
  });
});

describe("golden: custo, margem e lucro/hora por produto", () => {
  const { custoHoraPorOperacao, custoHoraEmpresa } = calcularCustoHoraEOperacoes(FUNCIONARIOS, FIXOS, 8.8, 25);
  const produtos = [PRODUTO_LINEAR, PRODUTO_CAN, PRODUTO_PREJUIZO, PRODUTO_SEM_ROTEIRO, PRODUTO_VALOR_ZERO];
  it("indicadores + margem de cada produto (inclui prejuízo, sem roteiro e valor 0)", () => {
    expect(produtos.map((p) => ({
      id: p.id,
      indicadores: calcularIndicadoresProducao(p, custoHoraPorOperacao, custoHoraEmpresa, PER),
      margem: calcularMargemProduto(p, custoHoraPorOperacao, custoHoraEmpresa, PER),
    }))).toMatchSnapshot();
  });
  it("ordenação por lucro/hora e integridade de roteiro", () => {
    const lucro = (p: Produto) => calcularMargemProduto(p, custoHoraPorOperacao, custoHoraEmpresa, PER).lucroHora;
    const maquinas: Maquina[] = [{ id: MAQ.r3, nome: "R3", operacao: "Rosquear", ativo: true }, { id: MAQ.em17, nome: "Em17", operacao: "Embalar", ativo: false }];
    expect({
      ordem: ordenarProdutosPorLucroHora(produtos, lucro).map((p) => p.id),
      integridadeLinear: analisarIntegridadeRoteiro(PRODUTO_LINEAR.roteiro, maquinas),
    }).toMatchSnapshot();
  });
  it("margem POR ROTA do produto canônico × soma serial (errada) do roteiro inteiro", () => {
    const mod = modelo();
    const rotas = margemPorRota(PRODUTO_CAN, mod, custoHoraPorOperacao, custoHoraEmpresa, PER);
    const semRota2 = modelo(); semRota2.rotas[1].ativa = false;
    expect({
      roteiroRota1: roteiroDaRota(PRODUTO_CAN, mod, mod.rotas[0].id).map((e) => e.id),
      roteiroRota2: roteiroDaRota(PRODUTO_CAN, mod, mod.rotas[1].id).map((e) => e.id),
      porRota: rotas.map((r) => ({ rota: r.rota.codigo, etapas: r.etapas, margem: r.margem })),
      serialRoteiroInteiro: calcularMargemProduto(PRODUTO_CAN, custoHoraPorOperacao, custoHoraEmpresa, PER),
      rotaInativa: margemPorRota(PRODUTO_CAN, semRota2, custoHoraPorOperacao, custoHoraEmpresa, PER).map((r) => r.rota.codigo),
    }).toMatchSnapshot();
  });
});

describe("golden: capacidade do produto único (rotas) e divisão de demanda", () => {
  const mod = modelo();
  it("capacidadeProdutoUnico: normal, rota automática sem M8, sem nenhuma rota", () => {
    expect({
      normal: capacidadeProdutoUnico(PRODUTO_CAN, SEL, mod, PER, H),
      semM8: capacidadeProdutoUnico(PRODUTO_CAN, { ...SEL, [C.m8]: [] }, mod, PER, H),
      semRosqueadeira: capacidadeProdutoUnico(PRODUTO_CAN, { ...SEL, [C.ros]: [] }, mod, PER, H),
      semNenhumaRota: capacidadeProdutoUnico(PRODUTO_CAN, { ...SEL, [C.ros]: [], [C.m8]: [] }, mod, PER, H),
    }).toMatchSnapshot();
  });
  it("viabilidadeItemComRotas: canônico × produto linear (função de sempre)", () => {
    const itCan = { produtoId: CAN, quantidade: 93300, maquinasPorEtapa: SEL };
    const itLin = { produtoId: "pL", quantidade: 50000, maquinasPorEtapa: { "pL-ros": [MAQ.r3], "pL-emb": [MAQ.em17] } };
    expect({
      canonico: viabilidadeItemComRotas(itCan, [PRODUTO_CAN, PRODUTO_LINEAR], PER, H, [mod]),
      linear: viabilidadeItemComRotas(itLin, [PRODUTO_CAN, PRODUTO_LINEAR], PER, H, [mod]),
    }).toMatchSnapshot();
  });
  it("dividirDemandaPorCapacidade + itensParaAnalise + horas por máquina + Possível com desdobramento", () => {
    const ITEM: PrevisaoItem = { id: "it-can", produtoId: CAN, produtoNome: "Conector", valorUnitario: 0.1825, quantidade: 93300, maquinasPorEtapa: SEL };
    const ITEM_L: PrevisaoItem = { id: "it-l", produtoId: "pL", produtoNome: "Niple linear", valorUnitario: 0.3, quantidade: 40000, maquinasPorEtapa: { "pL-ros": [MAQ.r3], "pL-emb": [MAQ.em17] } };
    const r = itensParaAnalise([ITEM, ITEM_L], [PRODUTO_CAN, PRODUTO_LINEAR], [mod], PER, H);
    const maquinas: Maquina[] = Object.entries(MAQ).map(([nome, id]) => ({ id, nome, operacao: "?", ativo: true }));
    expect({
      divisoes: {
        proporcional: dividirDemandaPorCapacidade(10000, [3, 1]),
        arredondamento: dividirDemandaPorCapacidade(10001, [1, 1]),
        semCapacidade: dividirDemandaPorCapacidade(100, [0, 0]),
        soSegunda: dividirDemandaPorCapacidade(100, [0, 5]),
        tresRotas: dividirDemandaPorCapacidade(7, [1, 1, 1]),
      },
      itensVirtuais: r.itens.map((i) => ({ id: i.id, produtoId: i.produtoId, quantidade: i.quantidade, maquinasPorEtapa: i.maquinasPorEtapa })),
      produtosVirtuais: r.produtos.map((p) => ({ id: p.id, nome: p.nome, etapas: p.roteiro.map((e) => e.id) })),
      divisao: r.divisao,
      horasPorMaquina: calcularHorasPorMaquina(r.itens, r.produtos, PER, H),
      capacidadeMaxima: calcularCapacidadeMaximaSemana(r.itens, r.produtos, maquinas, PER, H),
    }).toMatchSnapshot();
  });
  it("divisaoEntreRotas lida do plano (saída de cada rota) + casos sem dados", () => {
    const linhas = [
      { data: "2026-11-30", produtoId: CAN, etapaId: C.par, pecas: 6000 },
      { data: "2026-11-30", produtoId: CAN, etapaId: C.m8, pecas: 4200 },
      { data: "2026-12-01", produtoId: CAN, etapaId: C.par, pecas: 5500 },
      { data: "2026-12-01", produtoId: CAN, etapaId: C.m8, pecas: 0 }, // 0 não entra
      { data: "2026-12-01", produtoId: CAN, etapaId: C.eti, pecas: 9999 }, // trecho comum: não é saída de rota
      { data: "2026-12-01", produtoId: "outro", etapaId: C.par, pecas: 777 }, // outro produto
      { data: "2026-12-02", produtoId: CAN, etapaId: null, pecas: 50 },
    ];
    expect({
      saidas: saidasDasRotas(mod),
      divisao: divisaoEntreRotas(linhas, mod),
      semModelo: divisaoEntreRotas(linhas, null),
      semLinhas: divisaoEntreRotas([], mod),
    }).toMatchSnapshot();
  });
  it("produção final boa, demanda restante, rota da máquina e problemas do modelo", () => {
    expect({
      producaoFinal: producaoFinalBoa([{ etapaId: C.emb, quantidadeBoa: 30000 }, { etapaId: C.eti, quantidadeBoa: 41000 }, { etapaId: C.emb, quantidadeBoa: 1500 }], mod),
      restante: demandaRestante(93300, 31500),
      restanteExcedente: demandaRestante(1000, 1500),
      rotaDaMaquina: Object.fromEntries(Object.entries(MAQ).map(([k, id]) => [k, rotaDaMaquina(mod, id)])),
      maquinaDesconhecida: rotaDaMaquina(mod, "nao-existe"),
      problemas: problemasDoModelo(mod),
    }).toMatchSnapshot();
  });
});

describe("golden: valor N/A / indisponível (produto com rotas alternativas)", () => {
  it("indicadorOuIndisponivel devolve o sentinela (o cálculo linear nem roda) ou o resultado intacto", () => {
    const mod = modelo();
    let chamadas = 0;
    const calc = () => { chamadas += 1; return 42; };
    const comRotas = indicadorOuIndisponivel([CAN, "pL"], [mod], calc);
    const semRotas = indicadorOuIndisponivel(["pL"], [mod], calc);
    const semModelos = indicadorOuIndisponivel([CAN], [], calc);
    expect({ comRotas, semRotas, semModelos, chamadas, sentinela: INDISPONIVEL, ids: [...idsComRotasAlternativas([mod])], temRotas: modeloTemRotasAlternativas(mod) }).toMatchSnapshot();
  });
});
