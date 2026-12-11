import { describe, it, expect } from "vitest";
import { montarRespostaProtegida, remontarAlocacao, ordemNeutraDeExibicao } from "@/features/capacidade/alocacaoProtegida";
import { INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import type { AlocacaoItemResultado, AlocacaoSemanal, UsoPorOperacao } from "@/features/capacidade/types";
import type { Produto } from "@/types/domain";

const prod = (id: string, nome: string, referencia: string, valorUnitario: number): Produto => ({ id, nome, referencia, valorUnitario, ativo: true, prioridade: "media", roteiro: [] });
const P = [prod("p3", "Zeta", "A-01", 9.9), prod("p1", "Alfa", "B-02", 1.1), prod("p2", "Beta", "", 5.5)];
const linha = (p: Produto, lucroHora: number, quantidade: number, alocada: number, gargalo: string | null): AlocacaoItemResultado => ({
  produtoId: p.id, produtoNome: p.nome, quantidade, produto: p, lucroHora, quantidadeAlocada: alocada, deficit: quantidade - alocada, semFluxo: false, semProduto: false, gargalo,
});
const uso: UsoPorOperacao = { operacao: "Corte", total: 40, restante: 2, usado: 38, numMaquinas: 1, maquinasIntegrais: 0, horasParcial: 38, restanteDiasPeriodos: { dias: 0, periodos: 1 } };
// ordem de PRIORIDADE (lucro/hora): p2 > p3 > p1
const r2 = linha(P[2], 300, 10, 10, null), r3 = linha(P[0], 200, 10, 10, null), r1 = linha(P[1], 100, 10, 4, "Corte");
const aloc: AlocacaoSemanal = { resultados: [r2, r3, r1], usoPorOperacao: [uso], resumo: { atendidos: [r2, r3], comDeficit: [r1], operacoesComSobra: [uso] } };

describe("A3 — resposta protegida da Capacidade", () => {
  const resp = montarRespostaProtegida(aloc, P);
  const texto = JSON.stringify(resp);

  it("não leva preço, custo, margem, lucro/hora, receita, produto inteiro nem pontuação", () => {
    for (const proibido of ["valorUnitario", "lucroHora", "\"produto\"", "preco", "custo", "margem", "receita", "prioridade", "rank", "score", "9.9", "300"]) {
      expect(texto).not.toContain(proibido);
    }
    if (resp.indisponivel) throw new Error("esperava alocação");
    expect(Object.keys(resp.resultados[0]).sort()).toEqual(["deficit", "gargalo", "produtoId", "produtoNome", "quantidade", "quantidadeAlocada", "semFluxo", "semProduto"]);
  });

  it("a ORDEM não revela a prioridade: linhas e listas do resumo por código do produto (sem código por último), depois nome", () => {
    if (resp.indisponivel) throw new Error("esperava alocação");
    expect(resp.resultados.map((r) => r.produtoId)).toEqual(["p3", "p1", "p2"]); // A-01, B-02, (sem código)
    expect(resp.resumo.atendidos).toEqual(["p3", "p2"]); // na prioridade seria p2, p3
    expect(resp.resumo.comDeficit).toEqual(["p1"]);
  });

  it("as quantidades são exatamente as calculadas (nenhum número operacional muda)", () => {
    if (resp.indisponivel) throw new Error("esperava alocação");
    const porId = Object.fromEntries(resp.resultados.map((r) => [r.produtoId, [r.quantidade, r.quantidadeAlocada, r.deficit, r.gargalo]]));
    expect(porId).toEqual({ p1: [10, 4, 6, "Corte"], p2: [10, 10, 0, null], p3: [10, 10, 0, null] });
    expect(resp.usoPorOperacao).toEqual([uso]);
  });

  it("a tela remonta o mesmo formato com os produtos dela (preço oculto) e sem lucro/hora", () => {
    if (resp.indisponivel) throw new Error("esperava alocação");
    const ocultos = P.map((p) => ({ ...p, valorUnitario: 0, precoOculto: true as const }));
    const a = remontarAlocacao(resp, ocultos);
    expect(a.resultados.map((r) => [r.produtoId, r.quantidadeAlocada, r.produto?.precoOculto])).toEqual([["p3", 10, true], ["p1", 4, true], ["p2", 10, true]]);
    expect(a.resultados.every((r) => Number.isNaN(r.lucroHora))).toBe(true);
    expect(a.resumo.atendidos.map((r) => r.produtoId)).toEqual(["p3", "p2"]);
    expect(a.resumo.operacoesComSobra).toEqual([uso]);
  });

  it("rotas alternativas: devolve só o aviso de indisponível", () => {
    expect(montarRespostaProtegida(INDISPONIVEL, P)).toEqual({ indisponivel: true, mensagem: INDISPONIVEL.mensagem });
  });

  it("ordem neutra é estável e total (empate de código e nome => id)", () => {
    const l = [{ produtoId: "b", produtoNome: "X" }, { produtoId: "a", produtoNome: "X" }];
    expect(ordemNeutraDeExibicao(l, new Map([["a", "R"], ["b", "R"]])).map((x) => x.produtoId)).toEqual(["a", "b"]);
  });
});
