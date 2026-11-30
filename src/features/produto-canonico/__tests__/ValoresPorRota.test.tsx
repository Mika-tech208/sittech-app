import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import ValoresPorRota, { melhorLucroHora } from "../components/ValoresPorRota";
import RotasDoProduto from "../components/RotasDoProduto";
import { margemPorRota } from "../margemRotas";
import type { PeriodoComDuracao, Produto } from "@/types/domain";
import { C, CAN, MAQ, modelo } from "./fixture";

const m = (a: number, b: number) => ({ m1: a, m2: a, m3: a, t1: b, t2: b, t3: b });
const PER = ["m1", "m2", "m3", "t1", "t2", "t3"].map((id) => ({ id, nome: id, duracaoHoras: 1.5 })) as unknown as PeriodoComDuracao[];
const PRODUTO = {
  id: CAN, nome: "Conector", referencia: "", valorUnitario: 0.1825, ativo: true, prioridade: "media",
  roteiro: [
    { id: C.m8, operacao: "Rosquear + Parafusar", metas: m(1275, 1100), maquinasIds: [MAQ.m8] }, { id: C.ros, operacao: "Rosquear", metas: m(2000, 1600), maquinasIds: [MAQ.r3] },
    { id: C.par, operacao: "Parafusar", metas: m(1500, 1200), maquinasIds: [MAQ.p9] }, { id: C.eti, operacao: "Etiquetar", metas: m(3500, 3000), maquinasIds: [MAQ.et15] }, { id: C.emb, operacao: "Embalar", metas: m(5000, 4500), maquinasIds: [MAQ.em17] },
  ],
} as Produto;
const CUSTO = { Rosquear: 20, Parafusar: 20, "Rosquear + Parafusar": 25, Etiquetar: 18, Embalar: 16 };
const rotas = () => margemPorRota(PRODUTO, modelo(), CUSTO, 17, PER);
const moeda = (v: number) => `R$ ${v.toFixed(4)}`;

describe("ValoresPorRota (colunas da aba Produtos para produto único)", () => {
  it("uma linha por rota, na ordem das rotas, com o número de cada uma", () => {
    const rs = rotas();
    render(<ValoresPorRota rotas={rs} campo="custo" formatarMoeda={moeda} />);
    const linhas = [...screen.getByTestId("valores-por-rota-custo").children].map((e) => e.textContent);
    expect(linhas).toEqual([`Rota 1${moeda(rs[0].margem.custo)}`, `Rota 2${moeda(rs[1].margem.custo)}`]);
  });
  it("margem em % e lucro/hora em R$, iguais à fórmula única (calcularMargemProduto por rota)", () => {
    const rs = rotas();
    render(<><ValoresPorRota rotas={rs} campo="margem" formatarMoeda={moeda} /><ValoresPorRota rotas={rs} campo="lucroHora" formatarMoeda={moeda} /></>);
    expect(screen.getByTestId("valores-por-rota-margem").textContent).toBe(`Rota 1${rs[0].margem.margemPct.toFixed(0)}%Rota 2${rs[1].margem.margemPct.toFixed(0)}%`);
    expect(screen.getByTestId("valores-por-rota-lucroHora").textContent).toBe(`Rota 1${moeda(rs[0].margem.lucroHora)}Rota 2${moeda(rs[1].margem.lucroHora)}`);
    expect(rs.every((r) => r.margem.lucroHora > 0)).toBe(true);
  });
  it("a rota Automática (1 etapa a menos) custa menos e rende mais por hora que a Convencional", () => {
    const [conv, auto] = rotas();
    expect(auto.margem.custo).toBeLessThan(conv.margem.custo);
    expect(auto.margem.lucroHora).toBeGreaterThan(conv.margem.lucroHora);
    expect(melhorLucroHora([conv, auto])).toBe(auto.margem.lucroHora);
    expect(melhorLucroHora([])).toBe(0);
  });
  it("RotasDoProduto: o trecho comum vem dos dados (não do texto fixo)", () => {
    render(<RotasDoProduto rotas={rotas()} maquinas={[{ id: MAQ.m8, nome: "Máquina 8" }, { id: MAQ.r3, nome: "Rosqueadeira 3" }, { id: MAQ.p9, nome: "Parafusadeira 9" }, { id: MAQ.et15, nome: "Etiquetadora 15" }, { id: MAQ.em17, nome: "Embalagem 17" }]} formatarMoeda={moeda} />);
    expect(screen.getByTestId("rotas-do-produto").textContent).toContain("Etiquetadora 15 e Embalagem 17 são comuns às rotas.");
  });
});
