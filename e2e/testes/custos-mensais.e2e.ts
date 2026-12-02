// Defeitos PREEXISTENTES confirmados no software original (a414a62). Estes testes PASSAM enquanto o defeito existir
// e devem ser invertidos quando a correção for autorizada (nunca "consertados" mudando a expectativa sem a correção).
import { test, expect } from "./fixtures";
import { contar } from "../ambiente/ambiente";

test("defeito preexistente: Custos mensais quebra ao listar custos fixos (f.nome inexistente)", async ({ abrirComo, errosPagina }) => {
  expect(await contar("fixed_costs"), "há custos fixos no banco de teste").toBeGreaterThan(0);
  const p = await abrirComo("admin", "/?aba=custos");
  await p.waitForTimeout(4000);
  expect(errosPagina.join("\n")).toContain("Cannot read properties of undefined (reading 'trim')");
  await expect(p.getByText("Nenhum custo fixo cadastrado ainda.")).toHaveCount(0);
});
