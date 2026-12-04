import { describe, expect, it } from "vitest";
import { podeVerCustoPessoal } from "@/lib/precoVenda";

// Fase 9 (B2/O1): mesma regra da RLS de `funcionarios`/`funcionario_custos` (admin, Funcionários ou Custo por hora).
describe("podeVerCustoPessoal (ausência de permissão não é zero)", () => {
  const u = (...permissoes: string[]) => ({ papel: "usuario" as const, permissoes });
  it("admin, Funcionários e Custo por hora veem", () => {
    expect(podeVerCustoPessoal({ papel: "admin", permissoes: [] })).toBe(true);
    expect(podeVerCustoPessoal(u("funcionarios"))).toBe(true);
    expect(podeVerCustoPessoal(u("custo_hora"))).toBe(true);
    expect(podeVerCustoPessoal(u("financeiro", "custo_hora"))).toBe(true);
  });
  it("Financeiro sozinho (O1), Produtos, Previsão, Capacidade e sem sessão não veem", () => {
    for (const p of [u("financeiro"), u("produtos"), u("previsao"), u("capacidade"), u(), null, undefined]) expect(podeVerCustoPessoal(p)).toBe(false);
  });
});
