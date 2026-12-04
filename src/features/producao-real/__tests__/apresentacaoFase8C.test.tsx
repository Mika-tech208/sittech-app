// Fase 8 / Frente C — apresentação de Desvios e Validação (sem motor): indisponível = "—" + motivo (nunca 0),
// pt-BR, ordem preservada, linguagem de incerteza mantida e ressalvas uma vez por incidente.
import { fireEvent, render, screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

import FilaDesvios from "../desvios/components/FilaDesvios";
import ListaProdutosComDetalhe from "../validacao-previsao/components/ListaProdutosComDetalhe";
import RecursosEEvidencias from "../validacao-previsao/components/RecursosEEvidencias";
import { percentuaisDoTextoPtBR, percentualPtBR, horasPtBR, variacaoPtBR } from "../apresentacao";
import { MENSAGEM_INDICADOR_INDISPONIVEL } from "@/features/produto-canonico/indicadores";
import type { DesvioDetectado, IncidenteDesvio } from "../desvios/types";
import type { ItemValidacaoPrevisao, ResultadoValidacaoPrevisao } from "../validacao-previsao/types";

const filtros = { dataInicial: "2026-11-30", dataFinal: "2026-12-01", produtoId: "p1", maquinaId: "m1", operacaoId: "o1" } as unknown as DesvioDetectado["filtrosDrillDown"];
function desvio(id: string, titulo: string, extra: Partial<DesvioDetectado> = {}): DesvioDetectado {
  return {
    id, dominio: "produtividade", tipo: "performance_deteriorou", titulo,
    contexto: { produtoId: "p1", produtoNome: "Conector", operacaoId: "o1", operacaoNome: "Rosquear", maquinaId: "m1", maquinaNome: "Rosqueadeira 5" },
    janelaAtual: { dataInicial: "a", dataFinal: "b" }, janelaReferencia: { dataInicial: "c", dataFinal: "d" }, metrica: "Performance", unidade: "%",
    valorAtual: 85.2, valorReferencia: 96.8, deltaAbsoluto: -11.6, deltaPercentual: -12, magnitude: "leve", severidade: "critico",
    justificativaSeveridade: "Performance na faixa oficial crítica (<90%).", persistente: true, percentualPeriodosAfetados: 75,
    evidencias: [{ fonte: "Apontamentos", descricao: "Possível mudança de operador — não conclui causa.", contexto: "x", periodo: "y", valor: "4 de 5" }],
    impactos: [], possiveisFatores: [{ fator: "Mudança de operador", descricao: "Possível fator associado — vale investigar.", evidencia: { fonte: "f", descricao: "d", contexto: "c", periodo: "p", valor: "v" } }],
    confianca: "estimativa", amostra: {} as DesvioDetectado["amostra"], filtrosDrillDown: filtros, linkSugerido: "produtividade", origemJanela: "estrutural",
    ...extra,
  };
}
function incidente(id: string, sev: IncidenteDesvio["severidade"], principal: DesvioDetectado, efeitos: DesvioDetectado[] = []): IncidenteDesvio {
  return { id, contexto: principal.contexto, janelaAtual: principal.janelaAtual, janelaReferencia: principal.janelaReferencia, chaveFatorDominante: efeitos.length ? "Mudança de operador" : null, desvioPrincipal: principal, efeitos, severidade: sev, possiveisFatores: principal.possiveisFatores };
}

describe("formatação pt-BR (só apresentação)", () => {
  it("decimais com vírgula, indisponível = null (nunca 0)", () => {
    expect(percentualPtBR(96.8)).toBe("96,8%");
    expect(variacaoPtBR(12.34)).toBe("+12,3%");
    expect(variacaoPtBR(-12)).toBe("-12,0%");
    expect(horasPtBR(31.6)).toBe("31,6 h");
    for (const v of [null, undefined, NaN, Infinity]) { expect(percentualPtBR(v)).toBeNull(); expect(horasPtBR(v)).toBeNull(); }
    expect(percentualPtBR(0)).toBe("0,0%");
  });
  it("texto do motor: só o separador de percentuais muda", () => {
    expect(percentuaisDoTextoPtBR('Performance de Luva 1.1/4" caiu de 96.8% para 85.2%')).toBe('Performance de Luva 1.1/4" caiu de 96,8% para 85,2%');
    expect(percentuaisDoTextoPtBR("1.234 peças · 5 de 8 períodos · 40%")).toBe("1.234 peças · 5 de 8 períodos · 40%");
  });
});

describe("Desvios — fila e detalhe", () => {
  const incs = [
    incidente("i1", "critico", desvio("d1", "Performance caiu de 96.8% para 85.2%"), [desvio("d2", "Custo observado aumentou", { unidade: "R$", valorAtual: 0.04, valorReferencia: 0.03, confianca: "calculado" })]),
    incidente("i2", "atencao", desvio("d3", "Possível restrição operacional em Caixa — Montar Presilha", { severidade: "atencao" })),
    incidente("i3", "informativo", desvio("d4", "Sem produção recorrente", { severidade: "informativo", origemJanela: "operacional" })),
  ];

  it("mantém a ordem e a severidade recebidas; 'Possível restrição' continua possível", () => {
    render(<FilaDesvios incidentes={incs} />);
    const itens = document.querySelectorAll("[data-desvio-item]");
    expect([...itens].map((i) => i.getAttribute("data-sev"))).toEqual(["critico", "atencao", "informativo"]);
    expect(itens[1].querySelector("[data-campo=titulo]")?.textContent).toBe("Possível restrição operacional em Caixa — Montar Presilha");
    expect(screen.queryByText(/gargalo confirmado/)).toBeNull(); // nada vira "gargalo" na fila
    expect(within(itens[0] as HTMLElement).getByText("Crítico")).toBeTruthy();
  });

  it("detalhe: hierarquia, ressalvas uma vez, confiança por desvio, ações e aria-expanded", () => {
    render(<FilaDesvios incidentes={incs} />);
    const botao = within(document.querySelectorAll("[data-desvio-item]")[0] as HTMLElement).getByRole("button", { name: "Ver evidências" });
    expect(botao).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(botao);
    expect(botao).toHaveAttribute("aria-expanded", "true");
    const det = document.getElementById(botao.getAttribute("aria-controls")!)!;
    expect(det.textContent).toContain("96,8% → 85,2% (-12,0%)");
    expect(det.textContent).toMatch(/R\$\s0,03 → R\$\s0,04/);
    expect(det.textContent!.match(/não prova causa/g)).toHaveLength(1);
    expect(det.textContent!.match(/nunca causa confirmada/g)).toHaveLength(1);
    expect(det.querySelectorAll("[data-campo=evid]")).toHaveLength(2); // nenhuma evidência perdida
    expect([...det.querySelectorAll("[data-campo=confianca]")].map((e) => e.textContent)).toEqual(["Estimativa (nunca gargalo/causa confirmada)", "Calculado a partir dos snapshots oficiais"]);
    expect(det.querySelectorAll("[data-campo=bloco-janela]")).toHaveLength(1); // a janela do efeito é a mesma: não repete
    expect(within(det).getByRole("button", { name: "Ver na Produtividade" })).toBeTruthy();
    expect(within(det).getByRole("button", { name: "Ver em Funcionários" })).toBeTruthy();
  });

  it("vazio: estado do Precision UI com o mesmo texto", () => {
    render(<FilaDesvios incidentes={[]} />);
    expect(screen.getByText("Nenhum desvio identificado no filtro atual")).toBeTruthy();
    expect(screen.getByText("Tudo dentro do esperado, ou amostra insuficiente pra comparar.")).toBeTruthy();
  });
});

describe("Validação — indicador indisponível", () => {
  const base = {
    itemId: "it1", produtoId: "p1", produtoNome: "Pino", semanaInicio: "2026-11-30", previsto: 1000, realizadoOficial: 0, producaoAcabadaObservada: 400,
    divergenciaRealizado: 400, faltaOperacional: 600, tempoRestanteHoras: 31.6, capacidadeTeoricaRestante: 900, capacidadeProvavelRestante: null,
    fatoresProvaveisUsados: [], projecaoFinal: null, deficitProjetado: null, estado: "sem_estimativa", confianca: "indisponivel",
    restricaoTeorica: null, restricoesObservadas: [], wipLimitacaoAplicavel: true, filtrosDrillDown: filtros,
  } as unknown as ItemValidacaoPrevisao;

  it("provável sem amostra = '—' + motivo; nunca 0", () => {
    render(<ListaProdutosComDetalhe itens={[base]} />);
    const prov = document.querySelector("[data-campo=provavel] [data-campo=v]")!;
    expect(prov.querySelector("[data-valor-indisponivel]")).not.toBeNull();
    expect(prov.textContent).toContain("—");
    expect(prov.textContent).toContain("amostra insuficiente");
    expect(prov.textContent).not.toMatch(/\b0\b/);
    expect(document.querySelector("[data-campo=teorica] [data-campo=v]")!.textContent).toBe("900");
    fireEvent.click(screen.getByRole("button", { name: "Ver detalhe" }));
    expect(screen.getByText("Projeção indisponível — amostra insuficiente para capacidade provável neste(s) contexto(s).")).toBeTruthy();
    expect(document.querySelector("[data-campo=tempo] [data-campo=v]")!.textContent).toBe("31,6 h");
  });

  it("rotas alternativas: '—' + 'rotas alternativas' e a mensagem oficial exata (nenhum número de capacidade)", () => {
    render(<ListaProdutosComDetalhe itens={[{ ...base, estado: "indisponivel_rotas", indisponivelRotas: true, capacidadeTeoricaRestante: null } as ItemValidacaoPrevisao]} />);
    for (const k of ["teorica", "provavel"]) expect(document.querySelector(`[data-campo=${k}] [data-campo=v]`)!.textContent).toContain("rotas alternativas");
    expect(document.body.textContent).toContain(MENSAGEM_INDICADOR_INDISPONIVEL);
    fireEvent.click(screen.getByRole("button", { name: "Ver detalhe" }));
    expect(document.querySelector("[data-campo=projecao]")!.textContent).toContain(MENSAGEM_INDICADOR_INDISPONIVEL);
    expect(document.querySelector("[data-campo=wip]")).toBeNull();
  });

  it("recursos: uso por máquina indisponível mostra '—' + motivo e a mensagem oficial; horas em pt-BR quando há dados", () => {
    const r = { semanaInicio: "x", tempoRestanteHoras: 31.6, itens: [], recursosPressionados: [], recursosPressionadosIndisponivel: true, produtosForaDaPrevisao: [], evidenciasSemProducao: [] } as ResultadoValidacaoPrevisao;
    const { unmount } = render(<RecursosEEvidencias resultado={r} />);
    expect(document.body.textContent).toContain(MENSAGEM_INDICADOR_INDISPONIVEL);
    expect(document.querySelector("[data-valor-indisponivel]")).not.toBeNull();
    unmount();
    render(<RecursosEEvidencias resultado={{ ...r, recursosPressionadosIndisponivel: false, recursosPressionados: [{ maquinaId: "m", maquinaNome: "Rosq 5", horasRestantes: 10.25, horasNecessariasRestantes: 12.5, pctUso: 121.95, gargalo: true }] }} />);
    expect(screen.getByText("12,5 h")).toBeTruthy();
    expect(screen.getByText("122,0%")).toBeTruthy();
    expect(screen.getByText("Rosq 5 (gargalo)")).toBeTruthy(); // rótulo do motor de capacidade, inalterado
  });
});
