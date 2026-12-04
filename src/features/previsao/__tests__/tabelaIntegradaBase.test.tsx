// Tabela integrada (04/12) — RÉGUA DE DOM: os três componentes protegidos (ItensPrevistos, ProdutosProgramados, ProdutosProgramadosLegado),
// usados SEM a tabela integrada, devem renderizar exatamente o mesmo HTML de antes da extração das partes de apresentação.
// O snapshot (__snapshots__/tabelaIntegradaBase.test.tsx.snap) foi gravado UMA vez sobre o código de base 635c457, antes de qualquer
// mudança; depois da extração ele é só conferido (nunca rodar com -u para fazê-lo passar).
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import ItensPrevistos from "../components/ItensPrevistos";
import ProdutosProgramados from "../components/ProdutosProgramados";
import ProdutosProgramadosLegado from "../components/ProdutosProgramadosLegado";
import { calcularProdutosProgramados, calcularResumoProgramacaoPecas, comPossivelIndisponivel } from "../progressoSemana";
import { calcularProdutosProgramadosLegado, calcularResumoProgramacaoPecasLegado } from "../progressoLegado";
import type { Maquina, PeriodoComDuracao, Previsao, PrevisaoItem, Produto } from "@/types/domain";

const PER = [["m1", 1.6], ["m2", 1.6], ["t1", 1.3]].map(([id, h]) => ({ id, nome: id, duracaoHoras: h })) as unknown as PeriodoComDuracao[];
const metas = (a: number) => ({ m1: a, m2: a, t1: a });
const MAQS = [["mq1", "Torno 1", "Tornear"], ["mq2", "Torno 2", "Tornear"], ["mq3", "Embaladora 7", "Embalar"]]
  .map(([id, nome, operacao]) => ({ id, nome, operacao, ativo: true })) as unknown as Maquina[];
const prod = (id: string, nome: string, valor: number, roteiro: unknown[]) => ({ id, nome, referencia: "", valorUnitario: valor, ativo: true, prioridade: "media", roteiro }) as unknown as Produto;
const PRODUTOS = [
  prod("pA", "Peça A", 0.5, [{ id: "eA1", operacao: "Tornear", metas: metas(100), maquinasIds: ["mq1", "mq2"] }, { id: "eA2", operacao: "Embalar", metas: metas(400), maquinasIds: ["mq3"] }]),
  prod("pB", "Peça B com um nome bem longo para quebrar linha", 1.25, [{ id: "eB1", operacao: "Tornear", metas: metas(50), maquinasIds: ["mq1"] }]),
  prod("pC", "Peça C encerrada", 2, [{ id: "eC1", operacao: "Embalar", metas: metas(300), maquinasIds: ["mq3"] }]),
  prod("pD", "Peça D sem fluxo", 3, []),
];
const ITENS: PrevisaoItem[] = [
  { id: "iA", produtoId: "pA", produtoNome: "Peça A", valorUnitario: 0.5, quantidade: 200, maquinasPorEtapa: { eA1: ["mq1"], eA2: ["mq3"] }, quantidadeAdicional: 40 },
  { id: "iB", produtoId: "pB", produtoNome: "Peça B com um nome bem longo para quebrar linha", valorUnitario: 1.25, quantidade: 987654, maquinasPorEtapa: { eB1: ["mq1", "mq3"] } },
  { id: "iC", produtoId: "pC", produtoNome: "Peça C encerrada", valorUnitario: 2, quantidade: 0, maquinasPorEtapa: { eC1: ["mq3"] }, encerrado: { quantidadeOriginal: 500, adicionalOriginal: 0, encerradoEm: "2026-12-09T12:00:00Z", motivo: "Cliente adiou" } },
  { id: "iD", produtoId: "pD", produtoNome: "Peça D sem fluxo", valorUnitario: 3, quantidade: 10, maquinasPorEtapa: {} },
];
const SEMANA = { semanaInicio: "2026-12-07", itens: ITENS, itensRealizados: [], maquinasIndisponiveis: [] } as unknown as Previsao;
const ANALISE = {
  maquinas: [{ maquinaId: "mq1", nome: "Torno 1", horasNecessarias: 50, horasDisponiveis: 34, pct: 147 }],
  gargalos: [{ maquinaId: "mq1", nome: "Torno 1", pct: 147 }], atingivel: false, maquinaMaisCarregada: null,
} as never;
const brl = (v: number) => `R$ ${v.toFixed(2)}`;

function itens(extra: Partial<Parameters<typeof ItensPrevistos>[0]> = {}) {
  return render(
    <ItensPrevistos
      loading={false} produtos={PRODUTOS} maquinas={MAQS} periodosComDuracao={PER} horasPorMaquinaSemana={34} semana={SEMANA}
      showForm={false} setShowForm={() => undefined} editingId={null} form={{ produtoId: "", quantidade: "", maquinasPorEtapa: {} }}
      onSelecionarProduto={() => undefined} onQuantidadeChange={() => undefined} onToggleMaquina={() => undefined} onSubmit={() => undefined} salvando={false}
      onCancelar={() => undefined} onEditar={() => undefined} onExcluir={() => undefined} onEncerrar={() => undefined}
      analise={ANALISE} valorPrevistoSemana={1234.5} equipeProdutivaCount={3} formatBRL={brl} fotos={{ pA: "https://x/a.webp" }}
      {...extra}
    />,
  ).container.innerHTML;
}

const apontado = new Map([["pA", { apontadoReal: 260, ambiguoPecas: 7 }], ["pB", { apontadoReal: 1000, ambiguoPecas: 0 }], ["pC", { apontadoReal: 120, ambiguoPecas: 0 }], ["pZ", { apontadoReal: 33, ambiguoPecas: 0 }]]);
const resultados = [{ itemId: "iA", maximoPossivel: 180 }, { itemId: "iB", maximoPossivel: 5000 }] as never;

describe("régua de DOM dos componentes protegidos (sem a tabela integrada)", () => {
  it("ItensPrevistos: lista (ativos, encerrado, sem fluxo, adicional, gargalo compartilhado, seleção inválida) e rodapé", () => {
    expect(itens()).toMatchSnapshot();
  });
  it("ItensPrevistos: sem permissão de encerrar, rotas indisponíveis, equipe 0", () => {
    expect(itens({ onEncerrar: undefined, analise: { indisponivel: true, motivo: "rotas" } as never, equipeProdutivaCount: 0 })).toMatchSnapshot();
  });
  it("ProdutosProgramados: excedente, ambíguo, encerrado, possível indisponível, fora da previsão, apontado indisponível", () => {
    const prog = comPossivelIndisponivel(calcularProdutosProgramados(ITENS, resultados, apontado), new Set(["pB"]));
    const html = render(
      <ProdutosProgramados produtos={prog} naoPrevistos={[{ produtoId: "pZ", produtoNome: "Peça Z fora", apontadoReal: 33 }]} resumoPecas={calcularResumoProgramacaoPecas(prog)}
        apontadoIndisponivel="Não foi possível carregar o apontado real." fotos={{ pA: "https://x/a.webp" }} />,
    ).container.innerHTML;
    expect(html).toMatchSnapshot();
  });
  it("ProdutosProgramados: apontado real ainda não carregado (null)", () => {
    const prog = calcularProdutosProgramados(ITENS, resultados, null);
    expect(render(<ProdutosProgramados produtos={prog} naoPrevistos={[]} resumoPecas={calcularResumoProgramacaoPecas(prog)} />).container.innerHTML).toMatchSnapshot();
  });
  it("ProdutosProgramadosLegado: realizado manual, apontado diagnóstico, fora da previsão", () => {
    const leg = calcularProdutosProgramadosLegado(ITENS, resultados, new Map([["pA", 150], ["pB", 0]]), apontado);
    const html = render(
      <ProdutosProgramadosLegado produtos={leg} naoPrevistos={[{ produtoId: "pZ", produtoNome: "Peça Z fora", realizado: 12 }]} resumoPecas={calcularResumoProgramacaoPecasLegado(leg)} fotos={{ pA: "https://x/a.webp" }} />,
    ).container.innerHTML;
    expect(html).toMatchSnapshot();
  });
});
