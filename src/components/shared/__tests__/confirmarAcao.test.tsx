// Fase 9 (G1): confirmação de ação destrutiva — cancelar não chama nada; confirmar chama UMA vez (mesmo com duplo clique);
// falha (false ou erro) mantém o diálogo aberto com mensagem clara e não fecha como se tivesse dado certo.
import { act, fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmarAcao } from "../ConfirmarAcao";
import { PrecisionRoot } from "@/components/precision";

function montar(onConfirmar: () => Promise<boolean | void> | boolean | void, mensagemFalha?: string) {
  const onFechar = vi.fn();
  render(
    <PrecisionRoot theme="light">
      <ConfirmarAcao titulo="Excluir o produto Luva X?" consequencia="O cadastro é apagado." rotuloConfirmar="Excluir produto" onConfirmar={onConfirmar} onFechar={onFechar} mensagemFalha={mensagemFalha} />
    </PrecisionRoot>,
  );
  return { onFechar };
}

describe("ConfirmarAcao", () => {
  it("nomeia o registro e a consequência; foco inicial no Cancelar", () => {
    montar(vi.fn());
    expect(screen.getByText("Excluir o produto Luva X?")).toBeTruthy();
    expect(screen.getByText("O cadastro é apagado.")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("Cancelar");
  });

  it("cancelar e Esc não chamam a ação", () => {
    const acao = vi.fn();
    const { onFechar } = montar(acao);
    fireEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    fireEvent.keyDown(document.querySelector("dialog")!, { key: "Escape" });
    expect(acao).not.toHaveBeenCalled();
    expect(onFechar).toHaveBeenCalledTimes(2);
  });

  it("duplo clique no confirmar chama a ação uma vez só e fecha ao concluir", async () => {
    let resolver: (v: boolean) => void = () => {};
    const acao = vi.fn(() => new Promise<boolean>((r) => { resolver = r; }));
    const { onFechar } = montar(acao);
    const botao = screen.getByRole("button", { name: "Excluir produto" });
    fireEvent.click(botao);
    fireEvent.click(botao);
    expect(acao).toHaveBeenCalledTimes(1);
    await act(async () => { resolver(true); });
    expect(onFechar).toHaveBeenCalledTimes(1);
  });

  it("falha (false) mantém aberto, mostra a mensagem e não fecha", async () => {
    const { onFechar } = montar(async () => false, "Esse produto está em uso. Nada foi excluído.");
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Excluir produto" })); });
    expect(screen.getByRole("alert").textContent).toContain("Nada foi excluído.");
    expect(onFechar).not.toHaveBeenCalled();
  });

  it("erro lançado também vira falha (mensagem padrão)", async () => {
    const { onFechar } = montar(async () => { throw new Error("rede"); });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Excluir produto" })); });
    expect(screen.getByRole("alert").textContent).toContain("Nada foi alterado.");
    expect(onFechar).not.toHaveBeenCalled();
  });
});
