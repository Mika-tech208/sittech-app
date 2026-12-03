// Segurança 03/12: painel financeiro do Início só para admin ou Financeiro
// (a regra do PREÇO — admin/financeiro/produtos/previsao — é outra e não muda).
import { describe, expect, it } from "vitest";
import { podeVerPainelFinanceiro } from "@/lib/permissoes";
import { podeVerPrecoVenda } from "@/lib/precoVenda";

const u = (papel: "admin" | "usuario", permissoes: string[] = []) => ({ papel, permissoes });

describe("podeVerPainelFinanceiro", () => {
  it("admin e Financeiro veem", () => {
    expect(podeVerPainelFinanceiro(u("admin"))).toBe(true);
    expect(podeVerPainelFinanceiro(u("usuario", ["financeiro"]))).toBe(true);
    expect(podeVerPainelFinanceiro(u("usuario", ["financeiro", "producao_real_apontamento"]))).toBe(true);
  });

  it("sem Financeiro não vê, mesmo podendo ver o preço (Produtos/Previsão)", () => {
    for (const perms of [[], ["produtos"], ["previsao"], ["capacidade"], ["custo_hora"], ["escala_producao"],
      ["producao_real_apontamento"], ["producao_real_historico"], ["funcionarios", "custo_hora", "previsao", "produtos"]]) {
      expect(podeVerPainelFinanceiro(u("usuario", perms))).toBe(false);
    }
    expect(podeVerPrecoVenda(u("usuario", ["produtos"]))).toBe(true); // regra do preço inalterada
    expect(podeVerPrecoVenda(u("usuario", ["previsao"]))).toBe(true);
  });

  it("sem usuário não vê", () => {
    expect(podeVerPainelFinanceiro(null)).toBe(false);
    expect(podeVerPainelFinanceiro(undefined)).toBe(false);
  });
});
