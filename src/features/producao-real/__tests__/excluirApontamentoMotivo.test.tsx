// @vitest-environment jsdom
// D3 (auditoria): a exclusão de apontamento exige "Motivo da exclusão" — o botão só habilita com o motivo preenchido e a
// RPC excluir_apontamento_producao recebe p_motivo (o banco recusa sem motivo com MOTIVO_EXCLUSAO_OBRIGATORIO).
import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, screen, waitFor, fireEvent, cleanup } from "@testing-library/react";
import { mensagemErroExcluirApontamento } from "../calculations";

const rpc = vi.fn();
function builder() {
  const b: Record<string, unknown> = {};
  for (const m of ["select", "eq", "order", "returns", "in", "is", "limit"]) b[m] = () => b;
  b.then = (ok: (v: unknown) => unknown) => Promise.resolve({ data: [], error: null }).then(ok);
  return b;
}
vi.mock("@/services/supabase-client", () => ({ supabase: { from: () => builder(), rpc: (...a: unknown[]) => rpc(...a) } }));
import ResumoApontamentoModal from "../ResumoApontamentoModal";

const APONTAMENTO = {
  id: "ap-1", data: "2026-11-09", periodoId: "m1", periodoNome: "M1", maquinaId: "mq-1", maquinaNome: "Rosqueadeira 3", produtoId: "p-1", produtoNome: "Conector",
  funcionarioId: "f-1", funcionarioNome: "Operador", quantidadeProduzida: 100, quantidadeRefugo: 0, status: "produzindo" as const, motivoSemProducao: null, descricaoSemProducao: null, observacao: null,
  metaPeriodoVigente: 200, duracaoPeriodoHorasVigente: 1.6, performancePct: 50,
};

beforeEach(() => {
  cleanup(); rpc.mockReset();
  rpc.mockImplementation(async () => ({ data: null, error: null }));
});

describe("Excluir apontamento com motivo obrigatório (D3)", () => {
  it("o botão só habilita com o motivo, e a RPC recebe p_motivo sem espaços nas pontas", async () => {
    const onExcluido = vi.fn();
    render(<ResumoApontamentoModal apontamento={APONTAMENTO} funcionariosAtivos={[]} podeConverterStatus={false} podeExcluir onFechar={() => undefined} onEditado={() => undefined} onExcluido={onExcluido} />);
    fireEvent.click(screen.getByText("Excluir apontamento"));
    const botao = screen.getByText("Sim, excluir apontamento") as HTMLButtonElement;
    expect(screen.getByText("Motivo da exclusão (obrigatório)")).toBeTruthy();
    expect(botao.disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText(/duplicidade/i), { target: { value: "   " } });
    expect(botao.disabled).toBe(true);
    fireEvent.change(screen.getByPlaceholderText(/duplicidade/i), { target: { value: "  lançado em duplicidade " } });
    expect(botao.disabled).toBe(false);
    fireEvent.click(botao);
    await waitFor(() => expect(rpc).toHaveBeenCalledWith("excluir_apontamento_producao", { p_apontamento_id: "ap-1", p_motivo: "lançado em duplicidade" }));
    await waitFor(() => expect(onExcluido).toHaveBeenCalledWith("ap-1"));
  });

  it("transição: com o banco ainda sem a versão com motivo (PGRST202), exclui como hoje; outros erros não repetem a chamada", async () => {
    rpc.mockImplementationOnce(async () => ({ data: null, error: { code: "PGRST202", message: "Could not find the function" } }));
    const onExcluido = vi.fn();
    render(<ResumoApontamentoModal apontamento={APONTAMENTO} funcionariosAtivos={[]} podeConverterStatus={false} podeExcluir onFechar={() => undefined} onEditado={() => undefined} onExcluido={onExcluido} />);
    fireEvent.click(screen.getByText("Excluir apontamento"));
    fireEvent.change(screen.getByPlaceholderText(/duplicidade/i), { target: { value: "duplicado" } });
    fireEvent.click(screen.getByText("Sim, excluir apontamento"));
    await waitFor(() => expect(onExcluido).toHaveBeenCalledWith("ap-1"));
    expect(rpc).toHaveBeenNthCalledWith(1, "excluir_apontamento_producao", { p_apontamento_id: "ap-1", p_motivo: "duplicado" });
    expect(rpc).toHaveBeenNthCalledWith(2, "excluir_apontamento_producao", { p_apontamento_id: "ap-1" });

    cleanup(); rpc.mockReset();
    rpc.mockImplementation(async () => ({ data: null, error: { code: "P0001", message: "MOTIVO_EXCLUSAO_OBRIGATORIO: informe o motivo da exclusão" } }));
    const onExcluido2 = vi.fn();
    render(<ResumoApontamentoModal apontamento={APONTAMENTO} funcionariosAtivos={[]} podeConverterStatus={false} podeExcluir onFechar={() => undefined} onEditado={() => undefined} onExcluido={onExcluido2} />);
    fireEvent.click(screen.getByText("Excluir apontamento"));
    fireEvent.change(screen.getByPlaceholderText(/duplicidade/i), { target: { value: "duplicado" } });
    fireEvent.click(screen.getByText("Sim, excluir apontamento"));
    await waitFor(() => expect(screen.getByText("Informe o motivo da exclusão.")).toBeTruthy());
    expect(rpc).toHaveBeenCalledTimes(1);
    expect(onExcluido2).not.toHaveBeenCalled();
  });

  it("traduz a recusa do banco sem motivo", () => {
    expect(mensagemErroExcluirApontamento("MOTIVO_EXCLUSAO_OBRIGATORIO: informe o motivo da exclusão")).toBe("Informe o motivo da exclusão.");
    expect(mensagemErroExcluirApontamento("Usuário não tem permissão para excluir apontamentos")).toBe("Você não tem permissão para excluir apontamentos.");
  });
});
