// Sonda de vazamento de fuso (parte B): NÃO importa o ambiente golden. Roda depois da parte A no mesmo worker
// (ordem alfabética, 1 worker). Se o fuso da parte A vazar, process.env.TZ aqui seria "America/Sao_Paulo".
import { it, expect } from "vitest";
it("B: fora do golden o fuso não foi alterado pelo arquivo anterior", () => {
  expect(process.env.TZ).not.toBe("America/Sao_Paulo");
});
