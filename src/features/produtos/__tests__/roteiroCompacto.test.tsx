// Roteiro extenso recolhível (pedido aprovado em 04/12): > 4 etapas abre com 3 + "Mostrar mais N etapas" (que diz quais são),
// "Mostrar menos" volta; nada sai do DOM; aria-expanded/aria-controls; teclado (botão nativo); Ctrl+F (beforematch) abre.
import { describe, expect, it } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { Maquina, Periodo, RoteiroEtapa } from "@/types/domain";
import type { MargemRota } from "@/features/produto-canonico/margemRotas";
import LinhaProduto, { ROTEIRO_LIMITE, ROTEIRO_VISIVEIS, resumoRecolhidas, type LinhaProdutoProps } from "../components/LinhaProduto";
import { etapasDoFluxo, textoFluxoProduto } from "../apresentacao";

const PERIODOS = ["M1", "M2", "M3", "T1", "T2", "T3"].map((n) => ({ id: n.toLowerCase(), nome: n })) as Periodo[];
const MAQUINAS = ["Rosqueadeira 3", "Rosqueadeira 4", "Parafusadeira 9", "Etiquetadora 15", "Embalagem 17", "Embalagem 17B"].map((nome, i) => ({ id: `m${i}`, nome })) as Maquina[];
const metas = (v: number) => ({ m1: v, m2: v, m3: v, t1: v, t2: v, t3: v });
const etapa = (i: number, operacao: string, maqs: string[], v = 1000 + i): RoteiroEtapa => ({ id: `e${i}`, operacao, metas: metas(v), maquinasIds: maqs });

const OITO: RoteiroEtapa[] = [
  etapa(1, "Rosquear", ["m0", "m1"]), etapa(2, "Parafusar", ["m2"]), etapa(3, "Montar Presilha", []), etapa(4, "Rosquear + Parafusar", ["m1"]),
  etapa(5, "Etiquetar", ["m3"]), etapa(6, "Embalar", ["m4", "m5"]), etapa(7, "Solda", []), etapa(8, "Torno CNC", [], 1000000),
];

function props(roteiro: RoteiroEtapa[], extra: Partial<LinhaProdutoProps> = {}): LinhaProdutoProps {
  return {
    id: "p1", nome: "Produto de teste", referencia: "REF-1", pausado: false, foto: null, valorRecebido: "R$ 1,00",
    roteiro: { roteiro, temRoteiro: true, custo: "R$ 0,50", margem: "50%", lucroHora: "R$ 10,00" },
    rotas: null, maquinas: MAQUINAS, periodos: PERIODOS, formatarMoeda: (v) => `R$ ${v}`,
    onPausar: () => {}, onEditar: () => {}, onExcluir: () => {}, ...extra,
  };
}

const visiveis = (lista: HTMLElement) => within(lista).getAllByTestId("etapa").filter((li) => !li.hasAttribute("hidden"));

describe("roteiro extenso recolhível", () => {
  it(`até ${ROTEIRO_LIMITE} etapas: tudo visível e sem botão`, () => {
    render(<LinhaProduto {...props(OITO.slice(0, ROTEIRO_LIMITE))} />);
    expect(screen.queryByTestId("roteiro-expandir")).toBeNull();
    expect(screen.getAllByTestId("etapa").every((li) => !li.hasAttribute("hidden"))).toBe(true);
  });

  it("8 etapas: abre com 3, o botão diz quantas e quais (com nº de máquinas) e controla a lista", () => {
    render(<LinhaProduto {...props(OITO)} />);
    const lista = screen.getByRole("list", { name: "Etapas de Produto de teste" });
    expect(visiveis(lista)).toHaveLength(ROTEIRO_VISIVEIS);
    const bt = screen.getByRole("button", { name: /Mostrar mais 5 etapas/ });
    expect(bt).toHaveAttribute("aria-expanded", "false");
    expect(bt).toHaveAttribute("aria-controls", lista.id);
    expect(bt.textContent).toContain("Rosquear + Parafusar, Etiquetar, Embalar, Solda e Torno CNC · 4 máquinas");
  });

  it("nada sai do DOM: todas as etapas, máquinas e metas M1–T3 continuam no HTML; o resumo acessível segue completo", () => {
    render(<LinhaProduto {...props(OITO)} />);
    const etapas = screen.getAllByTestId("etapa");
    expect(etapas).toHaveLength(8);
    expect(screen.getAllByTestId("etapa-meta")).toHaveLength(8 * 6);
    expect(etapas[7].textContent).toContain("1.000.000");
    expect(screen.getByTestId("fluxo-texto").textContent).toBe(textoFluxoProduto(etapasDoFluxo(OITO, MAQUINAS, PERIODOS)));
  });

  it("mouse: Mostrar mais → todas visíveis e 'Mostrar menos'; Mostrar menos → volta a 3", () => {
    render(<LinhaProduto {...props(OITO)} />);
    const lista = screen.getByRole("list", { name: "Etapas de Produto de teste" });
    fireEvent.click(screen.getByRole("button", { name: /Mostrar mais 5 etapas/ }));
    const menos = screen.getByRole("button", { name: "Mostrar menos" });
    expect(menos).toHaveAttribute("aria-expanded", "true");
    expect(visiveis(lista)).toHaveLength(8);
    fireEvent.click(menos);
    expect(visiveis(lista)).toHaveLength(ROTEIRO_VISIVEIS);
    expect(screen.getByRole("button", { name: /Mostrar mais 5 etapas/ })).toHaveAttribute("aria-expanded", "false");
  });

  it("teclado: é um <button type=button> nativo e focável (Enter/Espaço nativos; testado no navegador em refino.e2e.ts), o foco fica no mesmo botão", () => {
    render(<LinhaProduto {...props(OITO)} />);
    const bt = screen.getByTestId("roteiro-expandir");
    expect(bt.tagName).toBe("BUTTON");
    expect(bt).toHaveAttribute("type", "button");
    bt.focus();
    fireEvent.click(bt);
    expect(bt).toHaveAttribute("aria-expanded", "true");
    expect(document.activeElement).toBe(bt);
  });

  it("Ctrl+F (beforematch numa etapa recolhida) abre o roteiro", () => {
    render(<LinhaProduto {...props(OITO)} />);
    const ultima = screen.getAllByTestId("etapa")[7];
    fireEvent(ultima, new Event("beforematch", { bubbles: true }));
    expect(screen.getByTestId("roteiro-expandir")).toHaveAttribute("aria-expanded", "true");
    expect(ultima).not.toHaveAttribute("hidden");
  });

  it("produto único: cada rota compacta de forma independente; etapas comuns contam como etapas normais", () => {
    const margem = { custo: 0.5, margemPct: 50, lucroHora: 10 } as MargemRota["margem"];
    const rotas = [
      { rota: { id: "r1", nome: "ROTA 1 — Longa", ordem: 1 }, etapas: 8, roteiro: OITO, margem },
      { rota: { id: "r2", nome: "ROTA 2 — Curta", ordem: 2 }, etapas: 3, roteiro: [OITO[0], OITO[1], OITO[7]], margem },
    ] as unknown as MargemRota[];
    render(<LinhaProduto {...props([], { roteiro: null, rotas })} />);
    const [r1, r2] = screen.getAllByTestId("rota");
    expect(within(r2).queryByTestId("roteiro-expandir")).toBeNull();
    const bt = within(r1).getByRole("button", { name: /Mostrar mais 5 etapas/ });
    expect(visiveis(within(r1).getByRole("list"))).toHaveLength(3);
    fireEvent.click(bt);
    expect(visiveis(within(r1).getByRole("list"))).toHaveLength(8);
    expect(visiveis(within(r2).getByRole("list"))).toHaveLength(3);
  });

  it("resumo: máquinas distintas e singular/plural/sem máquina", () => {
    const e = etapasDoFluxo(OITO, MAQUINAS, PERIODOS);
    expect(resumoRecolhidas(e.slice(6))).toBe("Solda e Torno CNC · sem máquina");
    expect(resumoRecolhidas(e.slice(3, 5))).toBe("Rosquear + Parafusar e Etiquetar · 2 máquinas");
    expect(resumoRecolhidas(e.slice(4, 5))).toBe("Etiquetar · 1 máquina");
  });
});
