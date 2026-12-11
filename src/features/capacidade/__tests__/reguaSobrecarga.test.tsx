// Fase 5b (refino): régua de capacidade acima de 100%. A régua do design system tem TETO visual (125%); 167%, 200% e 400%
// desenham o mesmo comprimento. Este teste garante que a TELA escreve o valor real e o excesso, para o comprimento não
// induzir leitura errada. Opcional (E2E_FIXTURE_HTML=<arquivo>): grava o HTML real do componente para a captura de 200%+
// (o motor atual não gera mais que ~200% com dados reais: ver docs/precision-ui/fase5b/capacidade-refino.md).
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import CapacidadePorOperacao, { AvisoSobrecarga } from "@/features/capacidade/components/CapacidadePorOperacao";
import type { UsoPorOperacao } from "@/features/capacidade/types";

const op = (operacao: string, total: number, usado: number): UsoPorOperacao => ({
  operacao, total, usado, restante: total - usado, numMaquinas: 1, maquinasIntegrais: Math.floor(usado / total), horasParcial: usado % total,
  restanteDiasPeriodos: { dias: 0, periodos: 0 },
});
const USOS = [
  op("Ociosa (40%)", 43.6, 17.44), op("Exatamente 100%", 43.6, 43.6), op("Sobrecarga 115%", 43.6, 50.14),
  op("Sobrecarga 167%", 34.9, 58.28), op("Sobrecarga 200%", 43.6, 87.2), op("Sobrecarga 250%", 43.6, 109), op("Sobrecarga 400%", 43.6, 174.4),
];

describe("régua de sobrecarga: valor real e excesso sempre escritos", () => {
  const html = renderToStaticMarkup(<CapacidadePorOperacao usoPorOperacao={USOS} />);
  const linhas = html.split('data-testid="cap-operacao"').slice(1);
  it("cada operação escreve o % real; o aria-label também", () => {
    expect(linhas).toHaveLength(7);
    for (const [i, pct] of ["40%", "100%", "115%", "167%", "200%", "250%", "400%"].entries()) {
      expect(linhas[i]).toContain(`<b>${pct}</b>`);
      expect(linhas[i]).toContain(`: ${pct} de 100%`);
    }
  });
  it("200%, 250% e 400% têm o MESMO desenho (teto) mas excessos escritos diferentes", () => {
    expect(linhas[4]).toContain("+100% acima da capacidade · 43,6 h a mais");
    expect(linhas[5]).toContain("+150% acima da capacidade · 65,4 h a mais");
    expect(linhas[6]).toContain("+300% acima da capacidade · 130,8 h a mais");
    for (const i of [4, 5, 6]) expect(linhas[i]).toContain('class="px-meter__more"'); // ponta "›" de corte
    expect(linhas[2]).not.toContain('class="px-meter__more"'); // 115% cabe na régua
    expect(html).toContain('data-testid="cap-legenda-teto"');
  });
  it("marca de 100% na escala e sob cada régua", () => {
    expect(html).toContain('data-testid="cap-marca-100"');
    expect(html.match(/class="px-meter__scale"/g)).toHaveLength(7);
  });
  it("sem sobrecarga: nada de excesso nem selo", () => {
    expect(linhas[0]).not.toContain("cap-excesso");
    expect(linhas[0]).not.toContain("Sobrecarga</");
  });
  // D5 (Fase 10, aprovado): este caso MUDOU de propósito. Antes: "100%" + selo "Sobrecarga" + "No limite: menos de 1 s".
  // Agora o excesso de -2^-49 h cabe no resíduo do arredondamento do motor (1e-9 peça × tempo por peça) => capacidade
  // totalmente usada, sem selo e sem aviso. Excesso real (72 s, 0,72 s) continua sobrecarga, escrito com precisão.
  const LIMITE = 1e-9 * (4.8 / 300); // TOLERANCIA_PECAS × tempo por peça (0,016 h) — ordem de grandeza do caso real
  it("no limite (Etiquetar 21/12, sobra -2^-49 h): com o limite do motor, sem selo nem aviso; a linha diz que está cheia", () => {
    const total = 34.866666666666667;
    const etiq = { ...op("Etiquetar", total, total), restante: -(2 ** -49) };
    const h = renderToStaticMarkup(<CapacidadePorOperacao usoPorOperacao={[etiq]} limiteResiduo={LIMITE} />);
    expect(h).toContain("<b>100%</b>");
    expect(h).not.toContain("Sobrecarga</");
    expect(h).toContain('data-sobrecarga="false"');
    expect(h).toContain("No limite: capacidade da semana totalmente usada, sem excesso.");
    expect(h).not.toContain("cap-excesso");
    const aviso = renderToStaticMarkup(<AvisoSobrecarga usoPorOperacao={[etiq, op("Rosquear + Parafusar", 34.9, 58.1)]} limiteResiduo={LIMITE} />);
    expect(aviso).toContain("<b>Rosquear + Parafusar</b>");
    expect(aviso).not.toContain("Etiquetar");
    expect(renderToStaticMarkup(<AvisoSobrecarga usoPorOperacao={[etiq]} limiteResiduo={LIMITE} />)).toBe("");
  });
  it("sem o limite (prop ausente = 0): critério antigo restante < 0, e o excesso ínfimo é escrito sem dizer 'no limite'", () => {
    const total = 34.866666666666667;
    const h = renderToStaticMarkup(<CapacidadePorOperacao usoPorOperacao={[{ ...op("Etiquetar", total, total), restante: -(2 ** -49) }]} />);
    expect(h).toContain("Sobrecarga</");
    expect(h).toContain("menos de 1 s acima da capacidade. Arredondado, aparece como 100%.");
    expect(h).not.toContain("0,0 h a mais");
  });
  it("excesso REAL pequeno continua sobrecarga com o limite do motor: 72 s e 0,72 s", () => {
    for (const [x, texto] of [[0.02, "0,02 h acima da capacidade"], [0.0002, "menos de 1 s acima da capacidade"]] as const) {
      const h = renderToStaticMarkup(<CapacidadePorOperacao usoPorOperacao={[{ ...op("Op", 40, 40 + x), restante: -x }]} limiteResiduo={LIMITE} />);
      expect(h).toContain("Sobrecarga</");
      expect(h).toContain(texto);
      expect(h).not.toContain("No limite");
    }
  });
  it.runIf(!!process.env.E2E_FIXTURE_HTML)("grava o HTML do componente para captura", () => {
    fs.writeFileSync(process.env.E2E_FIXTURE_HTML!, html);
  });
});
