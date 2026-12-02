// HISTÓRICO: registra o comportamento ANTERIOR à correção autorizada em 02/12/2026 (fix/arredondamento-possivel).
// Fora da suíte padrão (.diag.ts). Com a correção, os casos "registro" deixam de valer e os "defeito" passam.
// INVESTIGAÇÃO (não é golden, não altera código de produção) — `Math.floor` no "Possível" da Previsão.
// Pergunta: quando o software mostra 624 onde a regra dá 625, é erro de PONTO FLUTUANTE (o valor exato é
// inteiro, a conta em double dá 624,999…) ou FRAÇÃO LEGÍTIMA (só cabem 624 peças completas)?
//
// Método: para cada caso, (1) chama a função REAL do motor; (2) calcula o valor matemático EXATO com
// aritmética racional (BigInt), a partir dos MESMOS insumos inteiros (minutos dos períodos, metas, quantidades);
// (3) re-executa a função real trocando Math.floor TEMPORARIAMENTE pela regra de cada proposta (A/B/C) — só
// durante a chamada síncrona, sem tocar no arquivo de produção. Nas funções cobertas aqui o único Math.floor
// executado é o do resultado (calculations.ts:292 e :361, capacidadeRotas.ts:44 e :48).
//
// Convenção: `it(...)` registra o comportamento ATUAL (passa hoje); `it.fails(...)` afirma o valor EXATO e
// REPROVA hoje — prova o defeito sem deixar a suíte vermelha. Se o motor for corrigido, os `it.fails` passam a
// "falhar por passar" e devem virar `it` (sinal intencional).
// Relatório tabular: DIAG_ARREDONDAMENTO=1 npx vitest run src/__golden__/arredondamento.investigacao.test.ts
// Documento: docs/precision-ui/qualidade/arredondamento-possivel.md
import { describe, expect, it } from "vitest";
import { calcularCapacidadeMaximaSemana, calcularCapacidadeMaximaProduto } from "@/features/capacidade/calculations";
import { capacidadeProdutoUnico } from "@/features/produto-canonico/capacidadeRotas";
import { calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularHorasPorMaquinaSemana } from "@/lib/calculations/periodos";
import type { Maquina, Periodo, PeriodoComDuracao, PrevisaoItem, Produto, RoteiroEtapaMetas } from "@/types/domain";
import type { ModeloCanonico } from "@/features/produto-canonico/tipos";

// ------------------------------------------------------------------ racional exato (BigInt)
class Q {
  readonly n: bigint; readonly d: bigint;
  constructor(n: bigint, d: bigint = 1n) {
    if (d === 0n) throw new Error("divisão por zero");
    if (d < 0n) { n = -n; d = -d; }
    const g = Q.gcd(n < 0n ? -n : n, d);
    this.n = n / g; this.d = d / g;
  }
  static gcd(a: bigint, b: bigint): bigint { while (b) { [a, b] = [b, a % b]; } return a || 1n; }
  static of(v: number | bigint): Q { return new Q(BigInt(v)); }
  add(o: Q) { return new Q(this.n * o.d + o.n * this.d, this.d * o.d); }
  mul(o: Q) { return new Q(this.n * o.n, this.d * o.d); }
  div(o: Q) { return new Q(this.n * o.d, this.d * o.n); }
  lt(o: Q) { return this.n * o.d < o.n * this.d; }
  min(o: Q) { return this.lt(o) ? this : o; }
  floor(): number { const q = this.n / this.d; return Number(this.n < 0n && this.n % this.d !== 0n ? q - 1n : q); }
  isInt() { return this.d === 1n; }
  toString() { return this.isInt() ? `${this.n}` : `${this.n}/${this.d}`; }
}
const minutos = (p: Pick<Periodo, "inicio" | "fim">) => { const [h1, m1] = p.inicio.split(":").map(Number); const [h2, m2] = p.fim.split(":").map(Number); return h2 * 60 + m2 - (h1 * 60 + m1); };
/** tempo por peça EXATO (horas) = Σ minutos dos períodos com meta ÷ 60 ÷ Σ metas — mesma regra de tempoPorPecaEtapa. */
function tempoExato(metas: RoteiroEtapaMetas, periodos: Periodo[]): Q | null {
  let pecas = 0n, min = 0n;
  periodos.forEach((p) => { const meta = Number((metas as unknown as Record<string, number>)[p.id] || 0); const m = minutos(p); if (meta > 0 && m > 0) { pecas += BigInt(meta); min += BigInt(m); } });
  return pecas > 0n ? new Q(min, 60n * pecas) : null;
}

// ------------------------------------------------------------------ propostas (aplicadas ao valor antes do floor)
const FLOOR = Math.floor;
export const PROPOSTAS = {
  atual: (x: number) => FLOOR(x),
  A_abs1e9: (x: number) => FLOOR(x + 1e-9), // tolerância absoluta (padrão já usado na Escala: sugestaoWip/sugestaoAdicional/forecastBuffer)
  B_rel1e9: (x: number) => FLOOR(x + 1e-9 * Math.max(1, Math.abs(x))), // tolerância relativa à escala
  C_6casas: (x: number) => FLOOR(Math.round(x * 1e6) / 1e6), // arredonda a 6 casas antes do floor
} as const;
type NomeProposta = keyof typeof PROPOSTAS;
const NOMES = Object.keys(PROPOSTAS) as NomeProposta[];
/** Executa `fn` com Math.floor trocado pela proposta (só durante a chamada) e registra o valor bruto antes do floor. */
function comFloor<T>(p: NomeProposta, fn: () => T): { r: T; brutos: number[] } {
  const brutos: number[] = [];
  (Math as { floor: (x: number) => number }).floor = (x: number) => { brutos.push(x); return PROPOSTAS[p](x); };
  try { return { r: fn(), brutos }; } finally { (Math as { floor: (x: number) => number }).floor = FLOOR; }
}

// ------------------------------------------------------------------ fixtures
const P = (id: string, inicio: string, fim: string): Periodo => ({ id, nome: id.toUpperCase(), inicio, fim });
const PER_96: Periodo[] = [P("m1", "07:00", "08:36"), P("m2", "08:36", "10:12"), P("t1", "13:00", "14:36")]; // = caso 14 (1,6 h)
const PER_60: Periodo[] = [P("m1", "07:00", "08:00"), P("m2", "08:00", "09:00"), P("t1", "13:00", "14:00")];
const PER_90: Periodo[] = [P("m1", "07:00", "08:30"), P("m2", "08:30", "10:00"), P("t1", "13:00", "14:30")];
const PER_06: Periodo[] = [P("m1", "07:00", "07:06"), P("m2", "07:06", "07:12"), P("t1", "13:00", "13:06")]; // 0,1 h cada (0.1+0.1+0.1)
const PER_FABRICA: Periodo[] = [ // mesmos do golden previsaoCapacidade (6 períodos reais)
  P("m1", "07:12", "08:48"), P("m2", "08:48", "10:24"), P("m3", "10:24", "11:55"), P("t1", "13:00", "14:20"), P("t2", "14:20", "15:40"), P("t3", "15:40", "17:00"),
];
const comDuracao = (ps: Periodo[]): PeriodoComDuracao[] => calcularPeriodosComDuracao(ps);
const metasIguais = (ps: Periodo[], m: number): RoteiroEtapaMetas => Object.fromEntries(ps.map((p) => [p.id, m])) as unknown as RoteiroEtapaMetas;
const hSemanaFabrica = () => calcularHorasPorMaquinaSemana(calcularHorasPorDia(filtrarPeriodosValidos(comDuracao(PER_FABRICA))), 5); // cadeia real da app
const hSemanaFabricaExata = () => new Q(BigInt(PER_FABRICA.reduce((s, p) => s + minutos(p), 0) * 5), 60n);

const MAQ = (id: string, op = "Op"): Maquina => ({ id, nome: id, operacao: op, ativo: true });
interface EtapaDef { id: string; metas: RoteiroEtapaMetas; maquinas: string[] }
const produto = (id: string, etapas: EtapaDef[]): Produto => ({
  id, nome: id, referencia: id, valorUnitario: 1, ativo: true, prioridade: "media" as never,
  roteiro: etapas.map((e) => ({ id: e.id, operacao: e.id, metas: e.metas, maquinasIds: e.maquinas })),
});
const item = (id: string, prod: Produto, quantidade: number): PrevisaoItem => ({
  id, produtoId: prod.id, produtoNome: prod.nome, valorUnitario: 1, quantidade,
  maquinasPorEtapa: Object.fromEntries(prod.roteiro.map((e) => [e.id, e.maquinasIds])),
});

// ------------------------------------------------------------------ oráculos exatos
/** calcularCapacidadeMaximaSemana, caso SEM divisão de etapa entre 2+ máquinas (sem pesos de folga): exato. */
function oraculoSemana(itens: PrevisaoItem[], produtos: Produto[], periodos: Periodo[], H: Q): number[] {
  const necessidade = new Map<string, Q>();
  itens.forEach((it) => {
    const pr = produtos.find((p) => p.id === it.produtoId)!;
    pr.roteiro.forEach((e) => {
      const t = tempoExato(e.metas, periodos); const ids = it.maquinasPorEtapa?.[e.id] || [];
      if (!t || ids.length === 0) return;
      if (ids.length !== 1) throw new Error("oráculo só cobre 1 máquina por etapa");
      necessidade.set(ids[0], (necessidade.get(ids[0]) ?? Q.of(0)).add(Q.of(it.quantidade).mul(t)));
    });
  });
  return itens.map((it) => {
    const pr = produtos.find((p) => p.id === it.produtoId)!;
    let fator = Q.of(1);
    pr.roteiro.forEach((e) => { const ids = it.maquinasPorEtapa?.[e.id] || []; ids.forEach((id) => { const nec = necessidade.get(id); if (nec && nec.n > 0n) fator = fator.min(Q.of(1).min(H.div(nec))); }); });
    return Q.of(it.quantidade).mul(fator).floor();
  });
}
/** calcularCapacidadeMaximaProduto: min por etapa de (nº máquinas × H ÷ tempo por peça). */
function oraculoProduto(pr: Produto, periodos: Periodo[], H: Q): Q {
  let m: Q | null = null;
  pr.roteiro.forEach((e) => { const t = tempoExato(e.metas, periodos); if (!t) return; const c = Q.of(e.maquinasIds.length).mul(H).div(t); m = m ? m.min(c) : c; });
  return m ?? Q.of(0);
}

// ------------------------------------------------------------------ registro dos casos
interface Linha { codigo: string; classe: string; exato: string; bruto: number; valores: Record<NomeProposta, number>; esperado: number }
const TABELA: Linha[] = [];
function registrar(codigo: string, classe: string, exato: string, esperado: number, rodar: () => number, brutoIdx = -1): Linha {
  const valores = {} as Record<NomeProposta, number>; let bruto = NaN;
  NOMES.forEach((p) => { const { r, brutos } = comFloor(p, rodar); valores[p] = r; if (p === "atual") bruto = brutos.at(brutoIdx) as number; });
  const linha = { codigo, classe, exato, bruto, valores, esperado };
  TABELA.push(linha);
  return linha;
}

// Possível da semana: um item, uma máquina por etapa.
function semana(periodos: Periodo[], H: number, Hq: Q, itens: PrevisaoItem[], produtos: Produto[], maquinas: Maquina[], idx = 0) {
  const pcd = comDuracao(periodos);
  return {
    rodar: () => calcularCapacidadeMaximaSemana(itens, produtos, maquinas, pcd, H).resultadosPorItem[idx].maximoPossivel,
    exato: oraculoSemana(itens, produtos, periodos, Hq)[idx],
  };
}

// =========================================================================================
describe("arredondamento do Possível — float × fração legítima", () => {
  // ---------- 1. inteiro exato, sem erro de float
  it("INT: 3×60 min, meta 100, 10 h, 1000 pç → exato 1000 e o código devolve 1000", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_60, 100), maquinas: ["M1"] }]);
    const c = semana(PER_60, 10, Q.of(10), [item("i", pr, 1000)], [pr], [MAQ("M1")]);
    const l = registrar("INT", "inteiro exato", "1000", c.exato, c.rodar);
    expect(c.exato).toBe(1000);
    NOMES.forEach((p) => expect(l.valores[p]).toBe(1000));
  });

  // ---------- 2. caso 14: inteiro exato, double dá 624,999…
  const PR14 = produto("prod-1", [
    { id: "etapa-1", metas: metasIguais(PER_96, 100), maquinas: ["maq-1"] },
    { id: "etapa-2", metas: metasIguais(PER_96, 100), maquinas: ["maq-2"] },
  ]);
  const C14 = () => semana(PER_96, 10, Q.of(10), [item("it-1", PR14, 1000)], [PR14], [MAQ("maq-1"), MAQ("maq-2")]);
  it("FLOAT-14 (registro): caso 14 — exato 625 (= 10 h ÷ (4,8 h/300 pç)), o código devolve 624", () => {
    const c = C14();
    const l = registrar("FLOAT-14", "float (inteiro exato)", "625", c.exato, c.rodar);
    expect(c.exato).toBe(625);
    expect(l.valores.atual).toBe(624);
    expect(l.bruto).toBe(624.9999999999999);
    expect(l.valores.A_abs1e9).toBe(625); expect(l.valores.B_rel1e9).toBe(625); expect(l.valores.C_6casas).toBe(625);
  });
  it.fails("FLOAT-14 (defeito): o Possível do caso 14 deveria ser 625", () => {
    expect(C14().rodar()).toBe(625);
  });
  it("FLOAT-14 (origem): a cadeia exata de doubles que leva a 624,999…", () => {
    const d = 96 / 60; // 1.6 não é representável: 1.600000000000000088817…
    const soma = d + d + d; // tempoPorPecaEtapa: totalHorasMeta
    expect(soma).toBe(4.800000000000001); // 1 ulp ACIMA do double mais próximo de 4,8 (4.8 literal = 4.79999…98)
    const t = soma / 300; expect(t).toBe(0.016000000000000004); // exato: 2/125 = 0,016
    const h = 1000 * t; expect(h).toBe(16.000000000000004); // calcularHorasPorMaquina: horasTotalEtapa (exato 16)
    const razao = 10 / h; expect(razao).toBe(0.6249999999999999); // razaoPorMaquina (exato 5/8)
    expect(1000 * razao).toBe(624.9999999999999); // it.quantidade * fatorItem (exato 625)
    // contraprova: com a soma "certa" (4.8 literal) a conta fecharia
    expect(Math.floor(1000 * (10 / (1000 * (4.8 / 300))))).toBe(625);
  });

  // ---------- 3. tipo 0.1*3: períodos de 6 min (0,1 h)
  it.fails("FLOAT-01x3 (defeito): 3×6 min (0,1 h), meta 1/período, 0,3 h, 3 pç → exato 3, código dá 2", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_06, 1), maquinas: ["M1"] }]);
    expect(semana(PER_06, 0.3, new Q(3n, 10n), [item("i", pr, 3)], [pr], [MAQ("M1")]).rodar()).toBe(3);
  });
  it("FLOAT-01x3 (registro)", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_06, 1), maquinas: ["M1"] }]);
    const c = semana(PER_06, 0.3, new Q(3n, 10n), [item("i", pr, 3)], [pr], [MAQ("M1")]);
    const l = registrar("FLOAT-01x3", "float (inteiro exato)", "3", c.exato, c.rodar);
    expect(c.exato).toBe(3); expect(l.valores.atual).toBe(2); expect(l.bruto).toBe(2.999999999999999);
    expect(l.valores.A_abs1e9).toBe(3); expect(l.valores.B_rel1e9).toBe(3); expect(l.valores.C_6casas).toBe(3);
  });

  // ---------- 4. períodos reais da fábrica (golden), semana com 5 dias, máquina dedicada
  it("FLOAT-FABRICA (registro): períodos reais, meta 60, 5 dias, 50.000 pç previstas → exato 1800, código 1799", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_FABRICA, 60), maquinas: ["M1"] }]);
    const c = semana(PER_FABRICA, hSemanaFabrica(), hSemanaFabricaExata(), [item("i", pr, 50000)], [pr], [MAQ("M1")]);
    const l = registrar("FLOAT-FABRICA", "float (inteiro exato)", "1800", c.exato, c.rodar);
    expect(c.exato).toBe(1800); expect(l.valores.atual).toBe(1799);
    expect(l.valores.A_abs1e9).toBe(1800); expect(l.valores.B_rel1e9).toBe(1800); expect(l.valores.C_6casas).toBe(1800);
  });

  // ---------- 5. imediatamente ACIMA de um inteiro (fração legítima pequena)
  it("ACIMA: compartilhamento 10^6 + 1 pç na mesma máquina → 999.999,000001 → 999.999 (nenhuma proposta muda)", () => {
    const PER = PER_60; const pr = produto("p", [{ id: "e1", metas: metasIguais(PER, 100), maquinas: ["M1"] }]); // t = 0,01 h
    const itens = [item("a", pr, 1_000_000), item("b", pr, 1)];
    const c = semana(PER, 10_000, Q.of(10_000), itens, [pr], [MAQ("M1")], 0);
    const l = registrar("ACIMA", "fração legítima (acima)", "10^12/1000001", c.exato, c.rodar, 0);
    expect(c.exato).toBe(999_999);
    NOMES.forEach((p) => expect(l.valores[p]).toBe(999_999));
  });

  // ---------- 6. imediatamente ABAIXO por fração legítima (pequena escala)
  it("ABAIXO-LEGIT: o item pequeno do caso anterior → 0,999999000001 → 0 (nenhuma proposta muda)", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_60, 100), maquinas: ["M1"] }]);
    const itens = [item("a", pr, 1_000_000), item("b", pr, 1)];
    const c = semana(PER_60, 10_000, Q.of(10_000), itens, [pr], [MAQ("M1")], 1);
    const l = registrar("ABAIXO-LEGIT", "fração legítima (abaixo, 1e-6)", "1000000/1000001", c.exato, c.rodar);
    expect(c.exato).toBe(0);
    NOMES.forEach((p) => expect(l.valores[p]).toBe(0));
  });

  // ---------- 7. ABAIXO por fração legítima em ESCALA ALTA (armadilha da tolerância relativa)
  it("ABAIXO-LEGIT-10^6: 10^6 pç + 1 pç ultrarrápida na mesma máquina → 999.999,9999 → exato 999.999; B arredonda PARA CIMA indevidamente", () => {
    const prA = produto("pa", [{ id: "e1", metas: metasIguais(PER_60, 100), maquinas: ["M1"] }]); // 0,01 h/pç
    const prB = produto("pb", [{ id: "e1", metas: metasIguais(PER_60, 1_000_000), maquinas: ["M1"] }]); // 1e-6 h/pç
    const itens = [item("a", prA, 1_000_000), item("b", prB, 1)];
    const c = semana(PER_60, 10_000, Q.of(10_000), itens, [prA, prB], [MAQ("M1")], 0);
    const l = registrar("ABAIXO-LEGIT-1e6", "fração legítima (abaixo, 1e-4 em 10^6)", "10^16/(10^10+1)", c.exato, c.rodar, 0);
    expect(c.exato).toBe(999_999);
    expect(l.valores.atual).toBe(999_999); expect(l.valores.A_abs1e9).toBe(999_999); expect(l.valores.C_6casas).toBe(999_999);
    expect(l.valores.B_rel1e9).toBe(1_000_000); // ← proposta B erra aqui (1e-9 × 10^6 = 0,001 > 0,0001)
  });

  // ---------- 8. fração legítima comum
  it("FRACAO: 3×90 min, meta 100, 10 h, 1000 pç → 666,67 → 666 (nenhuma proposta muda)", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_90, 100), maquinas: ["M1"] }]);
    const c = semana(PER_90, 10, Q.of(10), [item("i", pr, 1000)], [pr], [MAQ("M1")]);
    const l = registrar("FRACAO", "fração legítima", "2000/3", c.exato, c.rodar);
    expect(c.exato).toBe(666);
    NOMES.forEach((p) => expect(l.valores[p]).toBe(666));
  });

  // ---------- 9. capacidade elevada (≥ 10^6)
  it("ALTA-SEMANA (registro): fábrica, meta 33.334, 2·10^6 previstas, 1 máquina → exato 1.000.020; código 1.000.019", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_FABRICA, 33_334), maquinas: ["M1"] }]);
    const c = semana(PER_FABRICA, hSemanaFabrica(), hSemanaFabricaExata(), [item("i", pr, 2_000_000)], [pr], [MAQ("M1")]);
    const l = registrar("ALTA-SEMANA", "float (inteiro exato, 10^6)", "1000020", c.exato, c.rodar);
    expect(c.exato).toBe(1_000_020); expect(l.valores.atual).toBe(1_000_019);
    expect(l.valores.A_abs1e9).toBe(1_000_020); expect(l.valores.B_rel1e9).toBe(1_000_020); expect(l.valores.C_6casas).toBe(1_000_020);
  });
  it("ALTA-PRODUTO (registro): calcularCapacidadeMaximaProduto, fábrica, meta 10.001, 6 máquinas → exato 1.800.180; código 1.800.179", () => {
    const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_FABRICA, 10_001), maquinas: ["M1", "M2", "M3", "M4", "M5", "M6"] }]);
    const pcd = comDuracao(PER_FABRICA); const H = hSemanaFabrica();
    const exato = oraculoProduto(pr, PER_FABRICA, hSemanaFabricaExata());
    const l = registrar("ALTA-PRODUTO", "float (inteiro exato, 10^6)", exato.toString(), exato.floor(),
      () => calcularCapacidadeMaximaProduto(pr.id, item("i", pr, 1).maquinasPorEtapa, [pr], pcd, H).maxPecas);
    expect(exato.isInt()).toBe(true); expect(exato.floor()).toBe(1_800_180);
    expect(l.valores.atual).toBe(1_800_179);
    expect(l.valores.A_abs1e9).toBe(1_800_180); expect(l.valores.B_rel1e9).toBe(1_800_180); expect(l.valores.C_6casas).toBe(1_800_180);
  });

  // ---------- 10. várias etapas: o gargalo define
  it("MULTI-ETAPA (gargalo float): 3 etapas (100/200/300 por período, 96 min), 10 h → gargalo etapa 1, exato 625, código 624", () => {
    const pr = produto("p", [
      { id: "e1", metas: metasIguais(PER_96, 100), maquinas: ["M1"] },
      { id: "e2", metas: metasIguais(PER_96, 200), maquinas: ["M2"] },
      { id: "e3", metas: metasIguais(PER_96, 300), maquinas: ["M3"] },
    ]);
    const c = semana(PER_96, 10, Q.of(10), [item("i", pr, 1000)], [pr], [MAQ("M1"), MAQ("M2"), MAQ("M3")]);
    const l = registrar("MULTI-ETAPA-FLOAT", "float (gargalo na etapa 1)", "625", c.exato, c.rodar);
    expect(c.exato).toBe(625); expect(l.valores.atual).toBe(624);
    expect(l.valores.A_abs1e9).toBe(625); expect(l.valores.B_rel1e9).toBe(625); expect(l.valores.C_6casas).toBe(625);
    const viab = calcularCapacidadeMaximaProduto(pr.id, item("i", pr, 1).maquinasPorEtapa, [pr], comDuracao(PER_96), 10);
    expect(viab.gargalo).toBe("e1"); expect(viab.maxPecas).toBe(624); // mesmo defeito na viabilidade ("consegue produzir até")
  });
  it("MULTI-ETAPA (gargalo legítimo): metas 100 e 99 → etapa 2 limita em 618,75 → 618 (nenhuma proposta muda)", () => {
    const pr = produto("p", [
      { id: "e1", metas: metasIguais(PER_96, 100), maquinas: ["M1"] },
      { id: "e2", metas: metasIguais(PER_96, 99), maquinas: ["M2"] },
    ]);
    const c = semana(PER_96, 10, Q.of(10), [item("i", pr, 1000)], [pr], [MAQ("M1"), MAQ("M2")]);
    const l = registrar("MULTI-ETAPA-LEGIT", "fração legítima (gargalo etapa 2)", "2475/4", c.exato, c.rodar);
    expect(c.exato).toBe(618);
    NOMES.forEach((p) => expect(l.valores[p]).toBe(618));
  });

  // ---------- 11. recurso compartilhado (máquina usada por dois produtos)
  it("COMPARTILHADO (registro): 2 produtos × 1000 pç na mesma máquina, 96 min/meta 100, 20 h → exato 625 cada; código 624 cada (perde 2 pç)", () => {
    const prA = produto("pa", [{ id: "e1", metas: metasIguais(PER_96, 100), maquinas: ["M1"] }]);
    const prB = produto("pb", [{ id: "e1", metas: metasIguais(PER_96, 100), maquinas: ["M1"] }]);
    const itens = [item("a", prA, 1000), item("b", prB, 1000)];
    const pcd = comDuracao(PER_96);
    const exatos = oraculoSemana(itens, [prA, prB], PER_96, Q.of(20));
    const l = registrar("COMPARTILHADO", "float (inteiro exato, máquina compartilhada)", "625+625", exatos[0] + exatos[1],
      () => calcularCapacidadeMaximaSemana(itens, [prA, prB], [MAQ("M1")], pcd, 20).resultadosPorItem.reduce((s, r) => s + r.maximoPossivel, 0), 0);
    expect(exatos).toEqual([625, 625]); expect(l.valores.atual).toBe(1248);
    expect(l.valores.A_abs1e9).toBe(1250); expect(l.valores.B_rel1e9).toBe(1250); expect(l.valores.C_6casas).toBe(1250);
  });

  // ---------- 12. produto canônico com rotas alternativas
  it("ROTAS (registro): 2 rotas iguais (96 min/meta 100, 1 máquina cada) + trecho comum folgado, 10 h → exato 625+625=1250; código 624+624=1248", () => {
    const pr = produto("canon", [
      { id: "r1", metas: metasIguais(PER_96, 100), maquinas: ["M1"] },
      { id: "r2", metas: metasIguais(PER_96, 100), maquinas: ["M2"] },
      { id: "c1", metas: metasIguais(PER_96, 10_000), maquinas: ["M3"] },
    ]);
    const modelo: ModeloCanonico = {
      produtoCanonicoId: "canon", codigo: "C", nomeExibicao: "Canônico",
      rotas: [
        { id: "R1", codigo: "CONVENCIONAL", nome: "Rota 1", tipo: "convencional", ordem: 1, ativa: true },
        { id: "R2", codigo: "AUTOMATICA", nome: "Rota 2", tipo: "automatica", ordem: 2, ativa: true },
      ],
      etapas: [{ etapaId: "r1", papel: "ROTA", rotaId: "R1" }, { etapaId: "r2", papel: "ROTA", rotaId: "R2" }, { etapaId: "c1", papel: "COMUM", rotaId: null }],
      arestas: [], produtosLegado: {}, etapasLegado: {},
    };
    const pcd = comDuracao(PER_96);
    const sel = item("i", pr, 1).maquinasPorEtapa;
    const exRota = Q.of(10).div(tempoExato(metasIguais(PER_96, 100), PER_96)!); // 625
    const exComum = Q.of(10).div(tempoExato(metasIguais(PER_96, 10_000), PER_96)!); // 62.500
    const exato = Math.min(exRota.floor() * 2, exComum.floor());
    const l = registrar("ROTAS", "float (soma de rotas)", "625+625", exato, () => capacidadeProdutoUnico(pr, sel, modelo, pcd, 10).maxPecas, 0);
    expect(exato).toBe(1250); expect(l.valores.atual).toBe(1248);
    expect(l.valores.A_abs1e9).toBe(1250); expect(l.valores.B_rel1e9).toBe(1250); expect(l.valores.C_6casas).toBe(1250);
  });

  // ---------- 13. varredura: frequência do defeito com os períodos reais da fábrica
  it("VARREDURA: períodos reais, metas 1..6000 iguais, 1–3 máquinas, 5 dias (calcularCapacidadeMaximaProduto) — conta divergências do exato", () => {
    const pcd = comDuracao(PER_FABRICA); const H = hSemanaFabrica(); const Hq = hSemanaFabricaExata();
    const erros: Record<NomeProposta, { abaixo: number; acima: number }> = Object.fromEntries(NOMES.map((p) => [p, { abaixo: 0, acima: 0 }])) as never;
    let total = 0;
    for (let meta = 1; meta <= 6000; meta += 1) {
      for (const n of [1, 2, 3]) {
        const pr = produto("p", [{ id: "e1", metas: metasIguais(PER_FABRICA, meta), maquinas: ["M1", "M2", "M3"].slice(0, n) }]);
        const ex = oraculoProduto(pr, PER_FABRICA, Hq).floor();
        const sel = item("i", pr, 1).maquinasPorEtapa;
        total++;
        NOMES.forEach((p) => { const v = comFloor(p, () => calcularCapacidadeMaximaProduto("p", sel, [pr], pcd, H).maxPecas).r; if (v < ex) erros[p].abaixo++; if (v > ex) erros[p].acima++; });
      }
    }
    TABELA.push({ codigo: `VARREDURA(${total})`, classe: "float: casos que perdem 1 pç", exato: "—", bruto: NaN, esperado: 0, valores: Object.fromEntries(NOMES.map((p) => [p, erros[p].abaixo + erros[p].acima])) as never });
    expect(total).toBe(18000);
    expect(erros.atual.abaixo).toBeGreaterThan(0); // o defeito é frequente com períodos reais
    expect(erros.atual.acima).toBe(0);
    (["A_abs1e9", "B_rel1e9", "C_6casas"] as NomeProposta[]).forEach((p) => expect(erros[p]).toEqual({ abaixo: 0, acima: 0 }));
    if (process.env.DIAG_ARREDONDAMENTO) console.log("varredura", total, JSON.stringify(erros));
  });

  it("relatório (DIAG_ARREDONDAMENTO=1 imprime a tabela)", () => {
    if (process.env.DIAG_ARREDONDAMENTO) {
      console.log(["| caso | classe | exato (racional) | bruto antes do floor | exato⌊⌋ | " + NOMES.join(" | ") + " |", "|---|---|---|---|---|" + NOMES.map(() => "---").join("|") + "|",
        ...TABELA.map((l) => `| ${l.codigo} | ${l.classe} | ${l.exato} | ${Number.isNaN(l.bruto) ? "—" : l.bruto} | ${l.esperado} | ${NOMES.map((p) => l.valores[p]).join(" | ")} |`)].join("\n"));
    }
    expect(TABELA.length).toBeGreaterThan(10);
  });
});
