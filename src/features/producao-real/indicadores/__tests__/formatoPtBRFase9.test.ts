// Fase 9 (G2): prova de equivalência numérica da troca de separador. Os formatadores continuam usando o MESMO toFixed;
// desfazer a vírgula devolve, caractere por caractere, o texto antigo (mesma precisão, mesmo arredondamento, mesmo "N/A").
import { describe, expect, it } from "vitest";
import { formatarPercentualIndicador } from "../format";
import { formatarPerformancePct } from "@/lib/performance";

const antigo = (v: number | null | undefined) => (v === null || v === undefined || !Number.isFinite(v) ? "N/A" : `${v.toFixed(1)}%`);
const valores: (number | null | undefined)[] = [null, undefined, NaN, Infinity, -Infinity, 0, -0, 0.05, 0.15, 0.25, 1.005, 99.95, 100, 106.1, 106.15, -191.3, -750.04, 1234.56, 1e-7];
for (let i = 0; i < 5000; i++) valores.push((Math.sin(i * 12.9898) * 43758.5453) % 2000);

describe("percentual pt-BR (Fase 9) — equivalência com o formato antigo", () => {
  it.each([["formatarPercentualIndicador", formatarPercentualIndicador], ["formatarPerformancePct", formatarPerformancePct]] as const)("%s", (_n, f) => {
    for (const v of valores) {
      const novo = f(v);
      expect(novo.includes(".")).toBe(false);
      expect(novo.replace(",", ".")).toBe(antigo(v));
    }
  });
  it("exemplos", () => {
    expect(formatarPercentualIndicador(106.1)).toBe("106,1%");
    expect(formatarPercentualIndicador(null)).toBe("N/A");
    expect(formatarPerformancePct(-191.34)).toBe("-191,3%");
  });
});
