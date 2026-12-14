// 04/12: testes de página (ex.: capacidade/__tests__/paginaRotasAlternativas.test.tsx, protegido) simulam
// @/lib/permissoes SÓ com temPermissao. A regra de custo/margem não pode depender desse módulo, senão a página
// quebra no teste (export ausente no mock) assim que o perfil puder ver o preço.
import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/permissoes", () => ({ temPermissao: () => true }));

import { podeVerCustoEMargem, podeVerPrecoVenda } from "@/lib/precoVenda";

describe("podeVerCustoEMargem com @/lib/permissoes simulado como nos testes de página", () => {
  it("continua disponível e aplica a regra pelas permissões do usuário", () => {
    expect(podeVerCustoEMargem({ papel: "admin" })).toBe(true);
    expect(podeVerCustoEMargem({ papel: "usuario", permissoes: ["previsao", "capacidade"] })).toBe(false);
    expect(podeVerPrecoVenda({ papel: "usuario", permissoes: ["previsao", "capacidade"] })).toBe(true);
    expect(podeVerCustoEMargem({ papel: "usuario", permissoes: ["financeiro", "custo_hora"] })).toBe(true);
  });
});
