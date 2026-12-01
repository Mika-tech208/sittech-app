import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { colors, contrastPairs, type PrecisionTheme } from "../tokens";
import { contrastRatio } from "../contrast";

const css = readFileSync(path.resolve(__dirname, "../tokens.css"), "utf8");

/** Extrai `--px-*: valor;` do primeiro bloco que começa com o seletor dado. */
function bloco(seletor: string): Record<string, string> {
  const ini = css.indexOf(`${seletor} {`);
  expect(ini, `bloco ${seletor} não encontrado`).toBeGreaterThanOrEqual(0);
  const fim = css.indexOf("\n}", ini);
  const corpo = css.slice(ini, fim);
  const out: Record<string, string> = {};
  for (const m of corpo.matchAll(/--px-([\w-]+):\s*([^;]+);/g)) out[m[1]] = m[2].trim();
  return out;
}

const norm = (v: string) => v.replace(/\s+/g, "").toLowerCase();

describe("tokens — paridade CSS × TS", () => {
  it.each<[PrecisionTheme, string]>([
    ["light", '[data-ui="precision"]'],
    ["dark", '[data-ui="precision"][data-theme="dark"]'],
  ])("tema %s: toda cor de tokens.ts existe com o mesmo valor em tokens.css", (tema, seletor) => {
    const doCss = bloco(seletor);
    for (const [k, v] of Object.entries(colors[tema])) {
      expect(doCss[k], `--px-${k} (${tema})`).toBeDefined();
      expect(norm(doCss[k]), `--px-${k} (${tema})`).toBe(norm(v));
    }
  });

  it("tokens só existem escopados em [data-ui=precision] (nada em :root)", () => {
    expect(css).not.toMatch(/:root\s*\{/);
    const seletores = [...css.matchAll(/^([^\s@/*}][^{]*)\{/gm)].map((m) => m[1].trim());
    for (const s of seletores) expect(s).toContain('[data-ui="precision"]');
  });

  it("verde institucional é #30B09B e o texto sobre ele é #1D1D1B nos dois temas", () => {
    for (const t of ["light", "dark"] as const) {
      expect(colors[t].green).toBe("#30B09B");
      expect(colors[t]["on-green"]).toBe("#1D1D1B");
    }
  });
});

describe("tokens — contraste WCAG AA", () => {
  for (const tema of ["light", "dark"] as const) {
    describe(`tema ${tema}`, () => {
      const t = colors[tema] as Record<string, string>;
      it.each(contrastPairs.map((p) => [p.name, p] as const))("%s", (_nome, p) => {
        const r = contrastRatio(t[p.fg], t[p.bg], p.on ? t[p.on] : undefined);
        expect(r, `${p.name} (${tema}) = ${r.toFixed(2)}:1`).toBeGreaterThanOrEqual(p.min);
      });
    });
  }

  it("calculadora confere valores conhecidos (preto/branco 21:1; verde/branco 2,69:1)", () => {
    expect(contrastRatio("#000000", "#FFFFFF")).toBeCloseTo(21, 1);
    expect(contrastRatio("#FFFFFF", "#30B09B")).toBeCloseTo(2.69, 1);
    expect(contrastRatio("#1D1D1B", "#30B09B")).toBeCloseTo(6.28, 1);
  });
});
