// A3 (Capacidade protegida): formato da alocação que o servidor devolve a quem NÃO calcula localmente.
// Só informação operacional: quantidades previstas e alocadas, déficit, gargalo (operação), situação e uso das
// operações. NUNCA: preço, custo, margem, lucro/hora, receita, posição/pontuação de prioridade.
// A ORDEM também não pode revelar a prioridade: as linhas saem por código (referência) e nome do produto.
// Este arquivo é puro (sem banco): usado pela rota no servidor (montar) e pela tela (remontar com os produtos dela).
import type { Produto } from "@/types/domain";
import type { AlocacaoItemResultado, AlocacaoSemanal, UsoPorOperacao } from "@/features/capacidade/types";
import type { Indisponivel } from "@/features/produto-canonico/indicadores";

export interface LinhaAlocacaoProtegida {
  produtoId: string;
  produtoNome: string;
  quantidade: number;
  quantidadeAlocada: number;
  deficit: number;
  semFluxo: boolean;
  semProduto: boolean;
  gargalo: string | null;
}
export type RespostaAlocacaoProtegida =
  | { indisponivel: true; mensagem: string }
  | {
      indisponivel: false;
      resultados: LinhaAlocacaoProtegida[];
      usoPorOperacao: UsoPorOperacao[];
      resumo: { atendidos: string[]; comDeficit: string[]; operacoesComSobra: string[] };
    };

const textoCmp = (a: string, b: string) => (a < b ? -1 : a > b ? 1 : 0);

/** Ordem de exibição neutra: código (referência) do produto, depois nome, depois id. Nunca a ordem de prioridade. */
export function ordemNeutraDeExibicao<T extends { produtoId: string; produtoNome: string }>(linhas: readonly T[], referenciaPorId: ReadonlyMap<string, string>): T[] {
  return [...linhas].sort((a, b) => {
    const ra = referenciaPorId.get(a.produtoId) ?? "", rb = referenciaPorId.get(b.produtoId) ?? "";
    if (ra !== rb) return ra === "" ? 1 : rb === "" ? -1 : textoCmp(ra, rb);
    return textoCmp(a.produtoNome, b.produtoNome) || textoCmp(a.produtoId, b.produtoId);
  });
}

/** Servidor: reduz a alocação calculada ao que o perfil pode receber (lista branca de campos) e reordena de forma neutra. */
export function montarRespostaProtegida(alocacao: AlocacaoSemanal | Indisponivel, produtos: readonly Produto[]): RespostaAlocacaoProtegida {
  if ("indisponivel" in alocacao && alocacao.indisponivel === true) return { indisponivel: true, mensagem: alocacao.mensagem };
  const a = alocacao as AlocacaoSemanal;
  const referencia = new Map(produtos.map((p) => [p.id, p.referencia || ""]));
  const linha = (r: AlocacaoItemResultado): LinhaAlocacaoProtegida => ({
    produtoId: r.produtoId, produtoNome: r.produtoNome, quantidade: r.quantidade, quantidadeAlocada: r.quantidadeAlocada,
    deficit: r.deficit, semFluxo: r.semFluxo, semProduto: r.semProduto, gargalo: r.gargalo,
  });
  const resultados = ordemNeutraDeExibicao(a.resultados.map(linha), referencia);
  const posicao = new Map(resultados.map((r, i) => [r.produtoId, i]));
  const idsNeutros = (lista: AlocacaoItemResultado[]) => lista.map((r) => r.produtoId).sort((x, y) => posicao.get(x)! - posicao.get(y)!);
  const usoPorOperacao = a.usoPorOperacao.map((u) => ({
    operacao: u.operacao, total: u.total, restante: u.restante, usado: u.usado, numMaquinas: u.numMaquinas,
    maquinasIntegrais: u.maquinasIntegrais, horasParcial: u.horasParcial,
    restanteDiasPeriodos: { dias: u.restanteDiasPeriodos.dias, periodos: u.restanteDiasPeriodos.periodos },
  }));
  return {
    indisponivel: false,
    resultados,
    usoPorOperacao,
    resumo: {
      atendidos: idsNeutros(a.resumo.atendidos),
      comDeficit: idsNeutros(a.resumo.comDeficit),
      operacoesComSobra: a.resumo.operacoesComSobra.map((u) => u.operacao),
    },
  };
}

/** Tela: remonta o formato que os componentes já usam, com os produtos que o próprio perfil carregou (preço oculto). */
export function remontarAlocacao(resp: Extract<RespostaAlocacaoProtegida, { indisponivel: false }>, produtos: readonly Produto[]): AlocacaoSemanal {
  const porId = new Map(produtos.map((p) => [p.id, p]));
  // lucroHora: nunca recebido; NaN deixa claro que não existe valor (a tela sem preço não mostra a coluna)
  const resultados: AlocacaoItemResultado[] = resp.resultados.map((r) => ({ ...r, produto: porId.get(r.produtoId) ?? null, lucroHora: Number.NaN }));
  const porProduto = new Map(resultados.map((r) => [r.produtoId, r]));
  const usoPorOp = new Map(resp.usoPorOperacao.map((u) => [u.operacao, u]));
  return {
    resultados,
    usoPorOperacao: resp.usoPorOperacao,
    resumo: {
      atendidos: resp.resumo.atendidos.map((id) => porProduto.get(id)).filter((r): r is AlocacaoItemResultado => !!r),
      comDeficit: resp.resumo.comDeficit.map((id) => porProduto.get(id)).filter((r): r is AlocacaoItemResultado => !!r),
      operacoesComSobra: resp.resumo.operacoesComSobra.map((op) => usoPorOp.get(op)).filter((u): u is UsoPorOperacao => !!u),
    },
  };
}
