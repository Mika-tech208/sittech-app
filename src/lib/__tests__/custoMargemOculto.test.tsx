// Segurança 04/12 (auditoria pós-V15): custo de produção, margem e lucro/hora só para admin ou Financeiro + Custo por hora.
// Quem vê o preço sem ver o custo (Produtos, Previsão) não pode ver "R$ 0,00" de custo, margem de 100% nem
// recomendação por "maior lucro/hora". Só apresentação: os cálculos não mudam.
import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { podeVerPainelFinanceiro } from "@/lib/permissoes";
import { podeVerCustoEMargem, podeVerPrecoVenda } from "@/lib/precoVenda";
import RotasDoProduto from "@/features/produto-canonico/components/RotasDoProduto";
import { gerarHtmlProgramacaoSemana } from "@/features/previsao/pdf";
import { prioridadeNeutra } from "@/features/capacidade/calculations";
import type { Maquina, PeriodoComDuracao, Previsao, PrevisaoItem, Produto } from "@/types/domain";
import type { MargemRota } from "@/features/produto-canonico/margemRotas";

const u = (papel: "admin" | "usuario", permissoes: string[] = []) => ({ papel, permissoes });

describe("podeVerCustoEMargem", () => {
  it("admin e Financeiro + Custo por hora veem", () => {
    expect(podeVerCustoEMargem(u("admin"))).toBe(true);
    expect(podeVerCustoEMargem(u("usuario", ["financeiro", "custo_hora"]))).toBe(true);
    expect(podeVerCustoEMargem(u("usuario", ["financeiro", "custo_hora", "produtos", "previsao"]))).toBe(true);
  });
  it("sem Financeiro, ou sem Custo por hora (custo incompleto), não vê — mesmo vendo o preço", () => {
    for (const perms of [[], ["produtos"], ["previsao"], ["capacidade"], ["previsao", "capacidade"], ["custo_hora"], ["custo_hora", "produtos"],
      ["financeiro"], ["financeiro", "produtos"], ["escala_producao"], ["producao_real_historico"], ["producao_real_apontamento"]]) {
      expect(podeVerCustoEMargem(u("usuario", perms))).toBe(false);
    }
    expect(podeVerPrecoVenda(u("usuario", ["produtos"]))).toBe(true); // regra do preço (V15) inalterada
    expect(podeVerPainelFinanceiro(u("usuario", ["financeiro"]))).toBe(true); // regra do Início inalterada
    expect(podeVerCustoEMargem(null)).toBe(false);
  });
});

describe("RotasDoProduto sem custo/margem", () => {
  const rotas = [
    { rota: { id: "r1", nome: "ROTA 1 — Convencional" }, roteiro: [{ id: "e1", operacao: "Rosquear", maquinasIds: [] }], margem: { custo: 0, margemPct: 100, margemRS: 1, lucroHora: 9 } },
  ] as unknown as MargemRota[];
  it("não mostra 'custo R$ 0,00 · margem 100%'; o fluxo continua", () => {
    render(<RotasDoProduto rotas={rotas} maquinas={[]} formatarMoeda={(v) => `R$ ${v.toFixed(2)}`} ocultarValores />);
    const t = screen.getByTestId("rotas-do-produto").textContent ?? "";
    expect(t).toContain("ROTA 1 — Convencional: Rosquear");
    expect(t).not.toMatch(/custo|margem|R\$|100%/);
  });
  it("padrão (quem vê): igual ao de antes", () => {
    render(<RotasDoProduto rotas={rotas} maquinas={[]} formatarMoeda={(v) => `R$ ${v.toFixed(2)}`} />);
    expect(screen.getAllByTestId("rotas-do-produto").at(-1)?.textContent).toContain(" · custo R$ 0.00 · margem 100%");
  });
});

describe("PDF da programação: sem '(maior lucro/hora)' para quem não vê custo", () => {
  const mt = (a: number) => ({ m1: a, m2: a, m3: a, t1: a, t2: a, t3: a });
  const PER = [["m1", 1.6], ["m2", 1.6], ["m3", 1.5], ["t1", 1.3], ["t2", 1.3], ["t3", 1.3]].map(([id, h]) => ({ id, nome: id, duracaoHoras: h, inicio: "07:00", fim: "08:00" })) as unknown as PeriodoComDuracao[];
  const prod = (id: string, nome: string, valor: number) => ({ id, nome, referencia: "", valorUnitario: valor, ativo: true, prioridade: "media",
    roteiro: [{ id: "e-" + id, operacao: "Embalar", metas: mt(1000), maquinasIds: ["mx"] }] }) as unknown as Produto;
  const A = prod("pa", "Produto A", 1), B = prod("pb", "Produto B", 5);
  const item = (p: Produto): PrevisaoItem => ({ id: "i" + p.id, produtoId: p.id, produtoNome: p.nome, valorUnitario: p.valorUnitario, quantidade: 500, maquinasPorEtapa: { ["e-" + p.id]: ["mx"] } });
  const prev: Previsao = { semanaInicio: "2026-11-09", itens: [item(A), item(B)], itensRealizados: [], maquinasIndisponiveis: [] };
  const MAQS = [{ id: "mx", nome: "Máq X", operacao: "Embalar", ativo: true }] as unknown as Maquina[];
  const base = { semanaAtual: "2026-11-09", semanaAtualRec: prev, produtos: [A, B], maquinas: MAQS, periodosComDuracao: PER, horasPorMaquinaSemana: 34, duracaoMediaPeriodo: 1.5, diasProdutivosSemana: 5, equipeProdutivaCount: 5 };
  it("quem vê: mantém o rótulo e a ordem por lucro/hora", () => {
    const html = gerarHtmlProgramacaoSemana({ ...base, getLucroHora: (p) => p.valorUnitario });
    expect(html).toContain("Produto B (maior lucro/hora)");
  });
  it("quem não vê: sem o rótulo, na ordem da previsão (prioridade neutra)", () => {
    const html = gerarHtmlProgramacaoSemana({ ...base, getLucroHora: prioridadeNeutra, mostrarLucroHora: false });
    expect(html).toContain("Observações");
    expect(html).not.toMatch(/lucro/i);
    expect(html.indexOf(">Produto A<")).toBeLessThan(html.indexOf(">Produto B<"));
  });
});
