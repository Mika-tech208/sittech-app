// ANTES (988cc99) × DEPOIS (redesign): os retratos da tela e do banco têm de ser IDÊNTICOS.
// Única normalização: a lista de botões do painel é comparada como CONJUNTO (o redesign agrupa "Informar máquina parada" e
// "REGULARIZAR…" no console do período; a ordem dos CARTÕES de máquina continua comparada posição a posição).
import fs from "node:fs";
import path from "node:path";
import { test, expect, PASTA_RETRATOS, lerRetrato } from "./comum";

const listar = (pasta: string): string[] => fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? listar(path.join(pasta, d.name)).map((f) => `${d.name}/${f}`) : [d.name]);
const nomes = listar(path.join(PASTA_RETRATOS, "antes")).filter((f) => f.endsWith(".json") && !/^(alvos|teclado)/.test(f)).map((f) => f.replace(/\.json$/, ""));

for (const nome of nomes) {
  test(`idêntico: ${nome}`, () => {
    const a = lerRetrato(nome, "antes");
    const d = lerRetrato(nome, "depois");
    if (nome.startsWith("painel-") && a.botoes) { a.botoes = [...a.botoes].sort(); d.botoes = [...d.botoes].sort(); }
    expect(d).toEqual(a);
  });
}
