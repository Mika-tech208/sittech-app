// GOLDEN MASTER — geração de escala (gerarEscala) nos cenários golden já existentes do projeto
// (src/features/escala/__tests__/cenariosGolden.ts: 5 semanas reais × N=14/16/18 + ausências, recursos indisponíveis,
// equidade, prefixo congelado e sintéticos), atingibilidade, cobertura da equipe e produção realizada por pool.
import { usarFusoDaFabrica } from "./_ambiente"; // 1º import: fixa o fuso antes dos demais módulos
usarFusoDaFabrica(); // fuso por arquivo + devolução no afterAll (sem vazar para outros arquivos)
import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import { gerarEscala } from "@/features/escala/gerarEscala";
import { analisarAtingibilidade } from "@/features/escala/atingibilidade";
import { calcularCobertura, resumirPessoasComPosto } from "@/features/escala/cobertura";
import { boasPorPool, restantePorPool, visivelNoCorte, type ApontamentoReal } from "@/features/escala/producaoReal";
import { cenariosGolden, hashDaSaida } from "@/features/escala/__tests__/cenariosGolden";
import { entrada, equipe, pool } from "@/features/escala/__tests__/helpers";
import type { EntradaEscala, ResultadoEscala } from "@/features/escala/types";

const sha = (v: unknown) => createHash("sha256").update(JSON.stringify(v)).digest("hex");

function resumo(e: EntradaEscala, r: ResultadoEscala) {
  const pecasPorPool: Record<string, number> = {};
  const motivos: Record<string, number> = {};
  r.alocacoes.forEach((a) => {
    if (a.maquinaId) pecasPorPool[`${a.produtoId}|${a.etapaId}`] = (pecasPorPool[`${a.produtoId}|${a.etapaId}`] ?? 0) + a.pecas;
    else motivos[a.motivoSemPosto ?? "?"] = (motivos[a.motivoSemPosto ?? "?"] ?? 0) + 1;
  });
  const alertasPorTipo: Record<string, number> = {};
  r.alertas.forEach((a) => { const t = a.tipo; alertasPorTipo[t] = (alertasPorTipo[t] ?? 0) + 1; });
  return {
    alocacoes: r.alocacoes.length,
    comPosto: r.alocacoes.filter((a) => a.maquinaId).length,
    excecoesRevezamento: r.alocacoes.filter((a) => a.excecaoRevezamento).length,
    pecasPorPool: Object.fromEntries(Object.entries(pecasPorPool).sort()),
    semPostoPorMotivo: Object.fromEntries(Object.entries(motivos).sort()),
    pecasRestantes: r.pecasRestantes,
    adicionalProduzido: r.adicionalProduzido,
    primeiraGeracaoComSemanaEmAndamento: r.primeiraGeracaoComSemanaEmAndamento,
    alertasPorTipo,
    hashAlocacoes: sha(r.alocacoes),
    hashAlertas: sha(r.alertas),
    hashResumoSlots: sha(r.resumoSlots),
    slots: e.slots.length,
    aPartirDe: e.aPartirDe,
  };
}

function atingibilidadeResumo(e: EntradaEscala, r: ResultadoEscala) {
  const a = analisarAtingibilidade(e, r);
  return {
    status: a.status, margem: a.margem, atingiveis: a.atingiveis, atingiveisNoLimite: a.atingiveisNoLimite, emRisco: a.emRisco,
    impossiveis: a.impossiveis, faltaTotalPlano: a.faltaTotalPlano, valorEmRisco: a.valorEmRisco, diagnosticoGlobal: a.diagnosticoGlobal,
    produtos: a.produtos,
  };
}

describe("golden: gerarEscala — cenários golden do projeto", () => {
  cenariosGolden().forEach((c) => {
    it(c.nome, () => {
      const r = gerarEscala(c.entrada);
      const cobertura = calcularCobertura(c.entrada, r);
      expect({
        hashDaSaidaProjeto: hashDaSaida(c.entrada), // mesmo hash usado pelos testes de não-regressão do motor
        resumo: resumo(c.entrada, r),
        atingibilidade: atingibilidadeResumo(c.entrada, r),
        cobertura: { percentual: cobertura.percentual, hash: sha(cobertura) },
        pessoasComPosto: resumirPessoasComPosto(c.entrada, r),
      }).toMatchSnapshot();
    });
  });
});

describe("golden: cenários sintéticos pequenos — saída COMPLETA", () => {
  const pequenos: Record<string, EntradaEscala> = {
    "1 produto, 2 etapas, 3 pessoas, 1 dia": entrada({
      funcionarios: equipe(3),
      pools: [
        pool({ produto: "pA", ordem: 1, op: "Rosquear", q: 1500, maquinas: ["R1", "R2"], mu: 200, valor: 0.25 }),
        pool({ produto: "pA", ordem: 2, op: "Embalar", q: 1500, maquinas: ["E1"], mu: 500, valor: 0.25 }),
      ],
    }),
    "demanda impossível (gargalo em E1)": entrada({
      funcionarios: equipe(4),
      pools: [pool({ produto: "pB", op: "Embalar", q: 99999, maquinas: ["E1"], mu: 300, valor: 0.4 }), pool({ produto: "pC", op: "Rosquear", q: 400, maquinas: ["R1"], mu: 100, valor: 2 })],
    }, ["2026-11-30", "2026-12-01"]),
    "máquina indisponível a partir de 01/12 10:00 + ausência": entrada({
      funcionarios: equipe(3),
      pools: [pool({ produto: "pD", op: "Rosquear", q: 3000, maquinas: ["R1", "R2"], mu: 150, valor: 0.3 })],
      indisponibilidades: [{ maquinaId: "R2", desdeMs: Date.parse("2026-12-01T13:00:00Z"), liberadaEmMs: null }],
      ausencias: [{ funcionarioId: "f02", data: "2026-12-01", inicioMin: null, fimMin: null }],
    }, ["2026-11-30", "2026-12-01"]),
  };
  Object.entries(pequenos).forEach(([nome, e]) => {
    it(nome, () => {
      const r = gerarEscala(e);
      expect({ resultado: r, atingibilidade: atingibilidadeResumo(e, r), cobertura: calcularCobertura(e, r) }).toMatchSnapshot();
    });
  });
});

describe("golden: produção realizada (boas) e restante por pool no corte", () => {
  it("visivelNoCorte + boasPorPool + restantePorPool (refugo e sem_producao não somam)", () => {
    const e = entrada({ funcionarios: equipe(3), pools: [pool({ produto: "A", etapa: "A-e1", op: "opX", q: 900, maquinas: ["m1"] }), pool({ produto: "B", etapa: "B-e1", op: "opY", q: 500, maquinas: ["m2"] })] }, ["2026-11-30", "2026-12-01"]);
    const S = e.slots;
    const ap = (slot: number, o: Partial<ApontamentoReal>): ApontamentoReal => ({
      data: S[slot].data, periodoId: S[slot].periodoId, funcionarioId: "f01", maquinaId: "m1", produtoId: "A", etapaId: "A-e1", operacaoId: "opX",
      boas: 90, refugo: 10, meta: 100, status: "produzindo", motivo: null, lancadoEmMs: S[slot].fimMs + 5 * 60_000, ...o,
    });
    const todos = [
      ap(0, { boas: 300, refugo: 12 }), ap(1, { boas: 450, refugo: 3 }), ap(1, { maquinaId: "m2", produtoId: "B", etapaId: "B-e1", operacaoId: "opY", boas: 700, refugo: 0 }), // B excede o previsto
      ap(2, { status: "sem_producao", produtoId: null, etapaId: null, operacaoId: null, boas: 0, refugo: 0, motivo: "falta_material" }),
      ap(2, { boas: 999 }), // período posterior ao corte: não entra
      ap(1, { boas: 50, lancadoEmMs: S[1].fimMs + 4 * 3_600_000 }), // lançado tarde: não entra
    ];
    const corteMs = S[1].fimMs + 10 * 60_000;
    const visiveis = visivelNoCorte(todos, S, 1, corteMs);
    const boas = boasPorPool(visiveis);
    expect({ visiveis: visiveis.length, boas, restante: restantePorPool(e.pools, boas) }).toMatchSnapshot();
  });
});
