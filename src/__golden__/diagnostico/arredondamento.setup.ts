// SIMULAÇÃO (não é código de produção) — impacto das propostas de arredondamento nos golden masters.
// Envolve as funções EXPORTADAS dos motores do "Possível" de modo que, DURANTE cada chamada (inclusive chamadas
// aninhadas e as feitas por outros módulos que importam estes), Math.floor seja a regra da proposta escolhida em
// ARREDONDAMENTO_PROPOSTA (A_abs1e9 | B_rel1e9 | C_6casas). O arquivo real não é tocado; snapshots não são gravados
// (rode com CI=true e SEM -u). Uso:
//   CI=true ARREDONDAMENTO_PROPOSTA=A_abs1e9 npx vitest run --config src/__golden__/diagnostico/vitest.arredondamento.config.ts
// Cada snapshot que reprovar = um número do golden que a proposta mudaria.
import { afterAll, vi } from "vitest";

const FLOOR = Math.floor;
const REGRAS: Record<string, (x: number) => number> = {
  A_abs1e9: (x) => FLOOR(x + 1e-9),
  B_rel1e9: (x) => FLOOR(x + 1e-9 * Math.max(1, Math.abs(x))),
  C_6casas: (x) => FLOOR(Math.round(x * 1e6) / 1e6),
  // SENTINELA (prova de que a simulação funciona): arredonda ao inteiro mais próximo — DEVE reprovar snapshots.
  Z_sentinela: (x) => FLOOR(x + 0.5),
};
const regra = REGRAS[process.env.ARREDONDAMENTO_PROPOSTA ?? ""];
if (!regra) throw new Error("defina ARREDONDAMENTO_PROPOSTA = " + Object.keys(REGRAS).join(" | "));
let profundidade = 0;
const g = globalThis as { __arredMudancas?: number };
g.__arredMudancas = 0;
const patched = (x: number) => { const v = regra(x); if (v !== FLOOR(x)) g.__arredMudancas = (g.__arredMudancas ?? 0) + 1; return v; };
function envolver<T extends Record<string, unknown>>(mod: T): T {
  const out: Record<string, unknown> = { ...mod };
  for (const [k, v] of Object.entries(mod)) {
    if (typeof v !== "function") continue;
    out[k] = function (this: unknown, ...args: unknown[]) {
      if (profundidade++ === 0) (Math as { floor: (x: number) => number }).floor = patched;
      try { return (v as (...a: unknown[]) => unknown).apply(this, args); } finally { if (--profundidade === 0) (Math as { floor: (x: number) => number }).floor = FLOOR; }
    };
  }
  return out as T;
}
vi.mock("@/features/capacidade/calculations", async (orig) => envolver(await orig()));
vi.mock("@/features/produto-canonico/capacidadeRotas", async (orig) => envolver(await orig()));
vi.mock("@/features/producao-real/validacao-previsao/capacidadeProvavel", async (orig) => envolver(await orig()));
afterAll(() => { console.log(`[arredondamento] ${process.env.ARREDONDAMENTO_PROPOSTA}: floors com resultado diferente do atual = ${g.__arredMudancas}`); });
