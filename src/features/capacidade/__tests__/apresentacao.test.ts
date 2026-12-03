// Equivalência da apresentação da Fase 5 com as expressões que estavam inline em CapacidadeSemanalPage.tsx (antes da Fase 5).
// Cada "antigo*" abaixo é cópia LITERAL da expressão anterior; nenhuma fórmula nova.
import { describe, expect, it } from "vitest";
import type { AlocacaoItemResultado, UsoPorOperacao } from "@/features/capacidade/types";
import {
  alocadoTexto, emSobrecarga, maquinasDaSemanaPorOperacao, percentualUso, situacaoAlocacao, textoDetalheOperacao, textoDiasProdutivos, textoUsoOperacao,
} from "../apresentacao";

const r = (p: Partial<AlocacaoItemResultado>): AlocacaoItemResultado => ({
  produtoId: "p", produtoNome: "P", quantidade: 100, produto: null, lucroHora: 1, quantidadeAlocada: 100, deficit: 0, semFluxo: false, semProduto: false, gargalo: null, ...p,
});
const u = (p: Partial<UsoPorOperacao>): UsoPorOperacao => ({
  operacao: "Op", total: 34.87, restante: 10, usado: 24.87, numMaquinas: 1, maquinasIntegrais: 0, horasParcial: 24.87, restanteDiasPeriodos: { dias: 0, periodos: 0 }, ...p,
});

/** CapacidadeSemanalPage.tsx antes da Fase 5, :357-358 (cor → tom). */
function antigaSituacao(x: AlocacaoItemResultado) {
  const cor = x.semProduto || x.semFluxo ? "var(--text-3)" : x.deficit > 0 ? (x.quantidadeAlocada === 0 ? "var(--danger)" : "var(--warning)") : "var(--accent)";
  const texto = x.semProduto ? "produto excluído" : x.semFluxo ? "sem fluxo" : x.deficit === 0 ? "Atendido" : x.quantidadeAlocada === 0 ? "Sem capacidade" : `Déficit ${Math.ceil(x.deficit)}`;
  return { texto, tom: ({ "var(--text-3)": "muted", "var(--danger)": "danger", "var(--warning)": "warning", "var(--accent)": "accent" } as const)[cor] };
}
/** :376 e :382-389 */
function antigoUso(x: UsoPorOperacao) {
  return `${x.usado.toFixed(1)}h de ${x.total.toFixed(1)}h · ${x.total > 0 ? `${((x.usado / x.total) * 100).toFixed(0)}%` : "—"}`;
}
function antigoDetalhe(x: UsoPorOperacao) {
  return `${x.usado <= 0.01
    ? "nenhuma máquina precisa rodar essa semana"
    : [
        x.maquinasIntegrais > 0 ? `${x.maquinasIntegrais} máquina${x.maquinasIntegrais > 1 ? "s" : ""} rodando a semana inteira` : null,
        x.horasParcial > 0.05 ? `mais 1 máquina por ${x.horasParcial.toFixed(1)}h` : null,
      ].filter(Boolean).join(" + ")} (${x.numMaquinas} cadastrada${x.numMaquinas > 1 ? "s" : ""})${x.restante > 0.01 ? ` · ${x.restante.toFixed(1)}h ociosas` : ""}`;
}

const RESULTADOS = [
  r({}), r({ deficit: 12000.4, quantidadeAlocada: 7999.6 }), r({ deficit: 10000, quantidadeAlocada: 0 }), r({ semFluxo: true, deficit: 1000, quantidadeAlocada: 0 }),
  r({ semProduto: true, semFluxo: true, deficit: 5, quantidadeAlocada: 0 }), r({ deficit: 0.2, quantidadeAlocada: 99.8 }), r({ deficit: -0.0001 }),
];
const USOS = [
  u({}), u({ usado: 58.13, restante: -23.26, maquinasIntegrais: 1, horasParcial: 23.26 }), u({ usado: 0, restante: 69.7, numMaquinas: 2, horasParcial: 0 }),
  u({ usado: 34.87, restante: 0, horasParcial: 34.87, numMaquinas: 2 }), u({ total: 0, usado: 0, restante: 0, numMaquinas: 1, horasParcial: 0 }),
  u({ usado: 0.005, restante: 34.86 }), u({ usado: 69.74, restante: 0.004, maquinasIntegrais: 2, horasParcial: 0.04, numMaquinas: 3 }),
];

describe("apresentação da Capacidade × expressões antigas", () => {
  it.each(RESULTADOS.map((x, i) => [i, x] as const))("situação/alocado %i idênticos", (_i, x) => {
    expect(situacaoAlocacao(x)).toEqual(antigaSituacao(x));
    expect(alocadoTexto(x)).toEqual({ texto: String(Math.floor(x.quantidadeAlocada)), tom: x.deficit > 0 ? "warning" : "" });
  });
  it.each(USOS.map((x, i) => [i, x] as const))("uso/detalhe da operação %i idênticos", (_i, x) => {
    const t = textoUsoOperacao(x);
    expect(`${t.horas} · ${t.pct}`).toBe(antigoUso(x));
    expect(textoDetalheOperacao(x)).toBe(antigoDetalhe(x));
    expect(emSobrecarga(x)).toBe(x.restante < 0); // mesma condição do vermelho antigo
  });
  it("percentual sem teto (sobrecarga visível) e indisponível = null, nunca 0", () => {
    expect(percentualUso(USOS[1])).toBeCloseTo((58.13 / 34.87) * 100, 10);
    expect(percentualUso(USOS[1])!).toBeGreaterThan(100);
    expect(percentualUso(USOS[4])).toBeNull();
    expect(percentualUso(USOS[2])).toBe(0); // capacidade existe e nada foi usado: 0% real
  });
  it("dias produtivos: singular/plural como antes", () => {
    expect(textoDiasProdutivos(1)).toBe("1 dia produtivo");
    expect(textoDiasProdutivos(0)).toBe("0 dias produtivos");
    expect(textoDiasProdutivos(4)).toBe("4 dias produtivos");
  });
  it("máquinas da semana: mesma ordem, só ativas, operações sem máquina somem, Parada só quando não marcada à mão", () => {
    const maquinas = [
      { id: "a", nome: "Rosq 3", operacao: "Rosquear", ativo: true }, { id: "b", nome: "Emb 17", operacao: "Embalar", ativo: true },
      { id: "c", nome: "Rosq 4", operacao: "Rosquear", ativo: false }, { id: "d", nome: "Mont 14", operacao: "Parafusar", ativo: true },
      { id: "e", nome: "Rosq 5", operacao: "Rosquear", ativo: true },
    ];
    const g = maquinasDaSemanaPorOperacao(["Embalar", "Rosquear", "Solda", "Parafusar"], maquinas,
      { maquinasIndisponiveis: ["d", "e"], maquinasIndisponiveisManuais: ["e"] }, new Set(["d", "e"]));
    expect(g.map((x) => x.operacao)).toEqual(["Embalar", "Rosquear", "Parafusar"]);
    expect(g[1].maquinas).toEqual([
      { id: "a", nome: "Rosq 3", indisponivel: false, emParada: false },
      { id: "e", nome: "Rosq 5", indisponivel: true, emParada: false }, // marcada à mão na Previsão: pode religar
    ]);
    expect(g[2].maquinas).toEqual([{ id: "d", nome: "Mont 14 — em Parada", indisponivel: true, emParada: true }]);
  });
});
