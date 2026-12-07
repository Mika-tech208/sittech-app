import { describe, expect, it } from "vitest";
import { abaLegadaProtegida, podeAbrirAbaLegada } from "../abasLegadas";
import { PERMISSOES_VALIDAS } from "@/lib/permissoes";

const u = (...permissoes: string[]) => ({ papel: "usuario" as const, permissoes });
const admin = { papel: "admin" as const, permissoes: [] };

describe("PV1: bloqueio próprio das abas legadas (mesmas chaves do menu)", () => {
  it("admin abre todas", () => {
    for (const aba of ["custos", "faturamento", "bi", "funcionarios", "importar", "usuarios"]) expect(podeAbrirAbaLegada(admin, aba)).toBe(true);
  });
  it("Financeiro abre Custos, Faturamento e Análise; não abre Funcionários, Importar e Usuários", () => {
    const f = u("financeiro");
    expect(["custos", "faturamento", "bi"].map((a) => podeAbrirAbaLegada(f, a))).toEqual([true, true, true]);
    expect(["funcionarios", "importar", "usuarios"].map((a) => podeAbrirAbaLegada(f, a))).toEqual([false, false, false]);
  });
  it("só Custo por hora não abre Custos mensais (a aba é do Financeiro, como no menu)", () => {
    expect(podeAbrirAbaLegada(u("custo_hora"), "custos")).toBe(false);
    expect(podeAbrirAbaLegada(u("custo_hora"), "funcionarios")).toBe(false);
  });
  it("Funcionários abre só o cadastro de funcionários", () => {
    expect(podeAbrirAbaLegada(u("funcionarios"), "funcionarios")).toBe(true);
    expect(podeAbrirAbaLegada(u("funcionarios"), "custos")).toBe(false);
  });
  it("nenhuma chave isolada (exceto financeiro/funcionarios) abre abas protegidas; só admin abre Importar/Usuários", () => {
    for (const p of PERMISSOES_VALIDAS) {
      const x = u(p);
      expect(podeAbrirAbaLegada(x, "importar")).toBe(false);
      expect(podeAbrirAbaLegada(x, "usuarios")).toBe(false);
      expect(podeAbrirAbaLegada(x, "custos")).toBe(p === "financeiro");
      expect(podeAbrirAbaLegada(x, "funcionarios")).toBe(p === "funcionarios");
    }
  });
  it("sem sessão: nada protegido abre; abas fora da lista não são bloqueadas aqui", () => {
    expect(podeAbrirAbaLegada(null, "custos")).toBe(false);
    expect(abaLegadaProtegida("inicio")).toBe(false);
    expect(podeAbrirAbaLegada(u(), "inicio")).toBe(true);
    expect(podeAbrirAbaLegada(u(), "prParadas")).toBe(true);
  });
});
