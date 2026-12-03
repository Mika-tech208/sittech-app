import { describe, it, expect } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  comPreco, lerPrecosItensPrevisao, lerPrecosProdutos, temPrecoOculto, viewDePrecoAusente, TAMANHO_PAGINA_PRECO,
} from "@/lib/precoVenda";

type Resp = { data: Record<string, unknown>[] | null; error: { code?: string; message?: string } | null };

// Cliente falso: registra as consultas e responde por tabela (e por faixa, para a paginação).
function clienteFalso(respostas: Record<string, (de: number, ate: number) => Resp>) {
  const chamadas: { tabela: string; colunas: string; filtro?: [string, string[]]; ordem?: string; faixa?: [number, number] }[] = [];
  const cliente = {
    from(tabela: string) {
      const c: (typeof chamadas)[number] = { tabela, colunas: "" };
      chamadas.push(c);
      const q = {
        select(colunas: string) { c.colunas = colunas; return q; },
        in(col: string, vals: string[]) { c.filtro = [col, vals]; return q; },
        order(col: string) { c.ordem = col; return q; },
        range(de: number, ate: number) {
          c.faixa = [de, ate];
          const f = respostas[tabela];
          return Promise.resolve(f ? f(de, ate) : { data: null, error: { code: "PGRST205", message: "Could not find the table" } });
        },
      };
      return q;
    },
  };
  return { cliente: cliente as unknown as SupabaseClient, chamadas };
}

describe("viewDePrecoAusente", () => {
  it("reconhece view inexistente (antes da migration / depois da reversão)", () => {
    expect(viewDePrecoAusente({ code: "PGRST205" })).toBe(true);
    expect(viewDePrecoAusente({ code: "42P01" })).toBe(true);
    expect(viewDePrecoAusente({ message: "Could not find the table 'public.produtos_preco_venda' in the schema cache" })).toBe(true);
  });
  it("não confunde permissão negada nem ausência de erro", () => {
    expect(viewDePrecoAusente({ code: "42501", message: "permission denied for table produtos" })).toBe(false);
    expect(viewDePrecoAusente(null)).toBe(false);
  });
});

describe("lerPrecosProdutos", () => {
  it("lê pela view de preço", async () => {
    const { cliente, chamadas } = clienteFalso({
      produtos_preco_venda: () => ({ data: [{ produto_id: "a", valor_unitario: "12.5" }, { produto_id: "b", valor_unitario: 3 }], error: null }),
    });
    const m = await lerPrecosProdutos(cliente);
    expect([...m]).toEqual([["a", 12.5], ["b", 3]]);
    expect(chamadas.map((c) => c.tabela)).toEqual(["produtos_preco_venda"]);
  });
  it("view vazia (sem permissão) => mapa vazio, sem tentar a tabela", async () => {
    const { cliente, chamadas } = clienteFalso({ produtos_preco_venda: () => ({ data: [], error: null }) });
    expect((await lerPrecosProdutos(cliente)).size).toBe(0);
    expect(chamadas).toHaveLength(1);
  });
  it("view ausente => lê a coluna da tabela como antes", async () => {
    const { cliente, chamadas } = clienteFalso({ produtos: () => ({ data: [{ id: "a", valor_unitario: 7 }], error: null }) });
    expect([...(await lerPrecosProdutos(cliente))]).toEqual([["a", 7]]);
    expect(chamadas.map((c) => `${c.tabela}:${c.colunas}`)).toEqual(["produtos_preco_venda:produto_id, valor_unitario", "produtos:id, valor_unitario"]);
  });
  it("tabela recusada (coluna revogada) => mapa vazio, sem lançar", async () => {
    const { cliente } = clienteFalso({
      produtos_preco_venda: () => ({ data: null, error: { code: "42501", message: "permission denied for view" } }),
    });
    expect((await lerPrecosProdutos(cliente)).size).toBe(0);
  });
  it("pagina além do max_rows do PostgREST", async () => {
    const total = TAMANHO_PAGINA_PRECO + 5;
    const { cliente, chamadas } = clienteFalso({
      produtos_preco_venda: (de, ate) => ({
        data: Array.from({ length: Math.max(0, Math.min(ate, total - 1) - de + 1) }, (_, k) => ({ produto_id: `p${de + k}`, valor_unitario: 1 })),
        error: null,
      }),
    });
    expect((await lerPrecosProdutos(cliente)).size).toBe(total);
    expect(chamadas).toHaveLength(2);
  });
});

describe("lerPrecosItensPrevisao", () => {
  it("filtra pelas previsões pedidas", async () => {
    const { cliente, chamadas } = clienteFalso({
      previsao_itens_preco_venda: () => ({ data: [{ item_id: "i1", previsao_id: "p1", valor_unitario: 9 }], error: null }),
    });
    expect([...(await lerPrecosItensPrevisao(cliente, ["p1"]))]).toEqual([["i1", 9]]);
    expect(chamadas[0].filtro).toEqual(["previsao_id", ["p1"]]);
  });
  it("sem previsões => nenhuma consulta", async () => {
    const { cliente, chamadas } = clienteFalso({});
    expect((await lerPrecosItensPrevisao(cliente, [])).size).toBe(0);
    expect(chamadas).toHaveLength(0);
  });
});

describe("comPreco / temPrecoOculto", () => {
  it("aplica o preço quando visível (sem marca)", () => {
    const r = comPreco({ id: "a", valorUnitario: 0, nome: "x" }, new Map([["a", 4.2]]));
    expect(r).toEqual({ id: "a", valorUnitario: 4.2, nome: "x" });
    expect("precoOculto" in r).toBe(false);
  });
  it("sem preço visível => 0 + precoOculto", () => {
    expect(comPreco({ id: "a", valorUnitario: 99 }, new Map())).toEqual({ id: "a", valorUnitario: 0, precoOculto: true });
  });
  it("gravação com item de preço oculto é detectada", () => {
    expect(temPrecoOculto({ itens: [{}, {}] })).toBe(false);
    expect(temPrecoOculto({ itensRealizados: [{ precoOculto: true }] })).toBe(true);
    expect(temPrecoOculto({})).toBe(false);
  });
});

describe("apresentação: quem pode ver o preço (mesma regra de pode_ver_preco_venda)", () => {
  it("admin, financeiro, produtos e previsao veem; os demais não", async () => {
    const { podeVerPrecoVenda } = await import("@/lib/precoVenda");
    expect(podeVerPrecoVenda({ papel: "admin" })).toBe(true);
    for (const p of ["financeiro", "produtos", "previsao"]) expect(podeVerPrecoVenda({ papel: "usuario", permissoes: [p] })).toBe(true);
    for (const p of ["escala_producao", "capacidade", "custo_hora", "producao_real_historico", "producao_real_apontamento"]) {
      expect(podeVerPrecoVenda({ papel: "usuario", permissoes: [p] }), p).toBe(false);
    }
    expect(podeVerPrecoVenda({ papel: "usuario", permissoes: [] })).toBe(false);
    expect(podeVerPrecoVenda(null)).toBe(false);
  });

  it("algumPrecoOculto detecta a marca", async () => {
    const { algumPrecoOculto } = await import("@/lib/precoVenda");
    expect(algumPrecoOculto([{}, { precoOculto: true }])).toBe(true);
    expect(algumPrecoOculto([{}])).toBe(false);
    expect(algumPrecoOculto(undefined)).toBe(false);
  });

  it("semValoresDeVenda remove só as chaves de valor de venda, em qualquer profundidade, sem alterar o original", async () => {
    const { semValoresDeVenda } = await import("@/lib/precoVenda");
    const original = {
      ok: true, semanaInicio: "2026-11-30",
      atingibilidade: { valorEmRisco: 10, produtos: [{ produtoId: "a", valorEmRisco: 5, faltaPlano: 3 }] },
      sugestao: { totalPecas: 4, valorPotencial: 99, porProduto: [{ produtoId: "a", valorUnitario: 12, valorPotencial: 48, adicional: 4 }] },
      sugestaoWip: null, lista: [1, 2],
    };
    const copia = JSON.parse(JSON.stringify(original));
    const limpo = semValoresDeVenda(original);
    expect(JSON.stringify(limpo)).not.toMatch(/valorEmRisco|valorPotencial|valorUnitario/);
    expect(limpo).toEqual({
      ok: true, semanaInicio: "2026-11-30",
      atingibilidade: { produtos: [{ produtoId: "a", faltaPlano: 3 }] },
      sugestao: { totalPecas: 4, porProduto: [{ produtoId: "a", adicional: 4 }] },
      sugestaoWip: null, lista: [1, 2],
    });
    expect(original).toEqual(copia);
  });
  it("semValoresDeVenda (03/12) remove também valorPosto/valorGrupo/receita/margemPorPeca, mas mantém 'margem' de atingibilidade (tolerância, não R$)", async () => {
    const { semValoresDeVenda } = await import("@/lib/precoVenda");
    const limpo = semValoresDeVenda({
      atingibilidade: { margem: 0.1, produtos: [] },
      postos: [{ maquinaId: "m", valorPosto: 7, pecas: 3 }], grupos: { valorGrupo: 1 },
      plano: [{ produtoId: "a", receita: 50, entregavel: 5 }], config: { margemPorPeca: { a: 2 }, objetivo: "EQUILIBRIO" },
    });
    expect(limpo).toEqual({
      atingibilidade: { margem: 0.1, produtos: [] },
      postos: [{ maquinaId: "m", pecas: 3 }], grupos: {},
      plano: [{ produtoId: "a", entregavel: 5 }], config: { objetivo: "EQUILIBRIO" },
    });
  });
});
