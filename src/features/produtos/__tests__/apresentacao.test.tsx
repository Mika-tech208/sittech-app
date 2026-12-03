// Equivalência da apresentação estruturada da Fase 4 com o texto da tela antiga (ProdutosPage :400-405 e RotasDoProduto).
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import RotasDoProduto from "@/features/produto-canonico/components/RotasDoProduto";
import { margemPorRota } from "@/features/produto-canonico/margemRotas";
import { C, CAN, MAQ, modelo } from "@/features/produto-canonico/__tests__/fixture";
import { corPorLucroHora, corPorMargemPct } from "@/lib/format";
import type { Maquina, Periodo, PeriodoComDuracao, Produto } from "@/types/domain";
import { etapasComunsIds, etapasDoFluxo, formatarMeta, notaRotas, textoFluxoProduto, tomDaCor } from "../apresentacao";

const PERIODOS = [
  { id: "m1", nome: "M1" }, { id: "m2", nome: "M2" }, { id: "m3", nome: "M3" },
  { id: "t1", nome: "T1" }, { id: "t2", nome: "T2" }, { id: "t3", nome: "T3" },
] as Periodo[];
const MAQUINAS = [
  { id: "a", nome: "Rosqueadeira 3" }, { id: "b", nome: "Rosqueadeira 4" }, { id: "c", nome: "Embalagem 17" }, { id: "d", nome: "Maquina Automatica 8 " },
] as Maquina[];

/** Cópia LITERAL da expressão antiga (ProdutosPage.tsx antes da Fase 4, linhas 400-405). */
function textoAntigo(p: Pick<Produto, "roteiro">, maquinas: Maquina[], periodos: Periodo[]) {
  return p.roteiro.map((e) => {
    const nomesMaquinas = maquinas.filter((m) => (e.maquinasIds || []).includes(m.id)).map((m) => m.nome);
    const metasTexto = periodos.map((per) => `${per.nome}:${(e.metas || {})[per.id as keyof typeof e.metas] || 0}`).join(" ");
    return `${e.operacao} (${metasTexto}${nomesMaquinas.length ? " · " + nomesMaquinas.join(", ") : ""})`;
  }).join(" → ");
}

const CASOS: Pick<Produto, "roteiro">[] = [
  { roteiro: [{ id: "1", operacao: "Embalar", metas: { m1: 3000, m2: 3000, m3: 3000, t1: 3000, t2: 3000, t3: 3000 }, maquinasIds: ["c"] }] },
  { roteiro: [
    { id: "1", operacao: "Rosquear", metas: { m1: 2600, m2: 2600, m3: 2600, t1: 2400, t2: 2400, t3: 2400 }, maquinasIds: ["a", "b", "x-inexistente"] },
    { id: "2", operacao: "Parafusar (Pino)", metas: { m1: 0.5, m2: 0, m3: 1000000, t1: 1, t2: 0, t3: 0 }, maquinasIds: [] },
    { id: "3", operacao: "Rosquear + Parafusar", metas: undefined as unknown as Produto["roteiro"][number]["metas"], maquinasIds: undefined as unknown as string[] },
    { id: "4", operacao: "Embalar", metas: { m1: 1, m2: 1, m3: 1, t1: 1, t2: 1, t3: 1 }, maquinasIds: ["d", "c"] },
  ] },
];

describe("apresentação estruturada × texto antigo do fluxo", () => {
  it.each(CASOS.map((c, i) => [i, c] as const))("caso %i: mesmo texto, mesmas metas e máquinas", (_i, caso) => {
    const etapas = etapasDoFluxo(caso.roteiro, MAQUINAS, PERIODOS);
    expect(textoFluxoProduto(etapas)).toBe(textoAntigo(caso, MAQUINAS, PERIODOS));
    expect(etapas.map((e) => e.operacao)).toEqual(caso.roteiro.map((e) => e.operacao));
  });

  it("meta formatada volta ao mesmo número (sem arredondar)", () => {
    for (const v of [0, 1, 0.5, 2500, 1000000, 1234.5678]) {
      expect(Number(formatarMeta(v).replace(/\./g, "").replace(",", "."))).toBe(v);
    }
  });
});

const m = (a: number, b: number) => ({ m1: a, m2: a, m3: a, t1: b, t2: b, t3: b });
const PER = ["m1", "m2", "m3", "t1", "t2", "t3"].map((id) => ({ id, nome: id, duracaoHoras: 1.5 })) as unknown as PeriodoComDuracao[];
const PRODUTO = {
  id: CAN, nome: "Conector", referencia: "", valorUnitario: 0.1825, ativo: true, prioridade: "media",
  roteiro: [
    { id: C.m8, operacao: "Rosquear + Parafusar", metas: m(1275, 1100), maquinasIds: [MAQ.m8] }, { id: C.ros, operacao: "Rosquear", metas: m(2000, 1600), maquinasIds: [MAQ.r3] },
    { id: C.par, operacao: "Parafusar", metas: m(1500, 1200), maquinasIds: [MAQ.p9] }, { id: C.eti, operacao: "Etiquetar", metas: m(3500, 3000), maquinasIds: [MAQ.et15, "et16-sintetica"] }, { id: C.emb, operacao: "Embalar", metas: m(5000, 4500), maquinasIds: [MAQ.em17] },
  ],
} as Produto;
const MAQ_CAN = [{ id: MAQ.m8, nome: "Máquina 8 " }, { id: MAQ.r3, nome: "Rosqueadeira 3" }, { id: MAQ.p9, nome: "Parafusadeira 9" }, { id: MAQ.et15, nome: "Etiquetadora 15" }, { id: "et16-sintetica", nome: "Etiquetadora 16" }, { id: MAQ.em17, nome: "Embalagem 17" }];
const fmt = (v: number) => `R$ ${v.toFixed(4)}`;

describe("rotas do produto único × RotasDoProduto (componente antigo)", () => {
  const rotas = margemPorRota(PRODUTO, modelo(), { Rosquear: 20, Parafusar: 20, "Rosquear + Parafusar": 25, Etiquetar: 18, Embalar: 16 }, 17, PER);

  it("nota de etapas comuns idêntica e linhas de rota reconstruíveis", () => {
    render(<RotasDoProduto rotas={rotas} maquinas={MAQ_CAN} formatarMoeda={fmt} />);
    const ps = [...screen.getByTestId("rotas-do-produto").querySelectorAll("p")].map((p) => p.textContent);
    expect(ps[ps.length - 1]).toBe(notaRotas(rotas, MAQ_CAN));
    rotas.forEach(({ rota, roteiro, margem }, i) => {
      const etapas = etapasDoFluxo(roteiro, MAQ_CAN, []);
      const linha = `${rota.nome}: ${etapas.map((e) => `${e.operacao}${e.maquinas.length ? ` (${e.maquinas.join(", ")})` : ""}`).join(" → ")} · custo ${fmt(margem.custo)} · margem ${margem.margemPct.toFixed(0)}%`;
      expect(ps[i]).toBe(linha);
    });
  });

  it("etapas comuns = presentes em todas as rotas; uma rota só = nenhuma comum e nota curta", () => {
    const ids = etapasComunsIds(rotas);
    for (const id of ids) expect(rotas.every((r) => r.roteiro.some((e) => e.id === id))).toBe(true);
    expect(ids.size).toBeGreaterThan(0);
    expect(etapasComunsIds(rotas.slice(0, 1)).size).toBe(0);
    render(<RotasDoProduto rotas={rotas.slice(0, 1)} maquinas={MAQ_CAN} formatarMoeda={fmt} />);
    const ultimas = screen.getAllByText(/O sistema escolhe/);
    expect(ultimas[ultimas.length - 1].textContent).toBe(notaRotas(rotas.slice(0, 1), MAQ_CAN));
  });
});

describe("tomDaCor só traduz a cor já decidida por format.ts", () => {
  it.each([-10, 0, 5, 19.99, 20, 75])("margem/lucro %p", (v) => {
    expect(tomDaCor(corPorMargemPct(v))).toBe(v < 0 ? "critico" : v < 20 ? "atencao" : "positivo");
    expect(tomDaCor(corPorLucroHora(v))).toBe(v < 0 ? "critico" : v < 20 ? "atencao" : "positivo");
  });
  it("sem cor (produto pausado ou sem roteiro) = sem tom", () => expect(tomDaCor(undefined)).toBeUndefined());
});
