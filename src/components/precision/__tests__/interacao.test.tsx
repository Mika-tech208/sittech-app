import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { Dialog, Drawer, Tabs } from "..";

function ComDialogo({ drawer = false, onClose }: { drawer?: boolean; onClose?: () => void }) {
  const [open, setOpen] = useState(false);
  const C = drawer ? Drawer : Dialog;
  const fechar = () => {
    onClose?.();
    setOpen(false);
  };
  return (
    <>
      <button type="button" onClick={() => setOpen(true)}>Abrir</button>
      <C open={open} onClose={fechar} title="Encerrar produção?" description="Descrição do diálogo." footer={<button type="button">Confirmar</button>}>
        <input aria-label="Motivo" />
      </C>
    </>
  );
}

describe.each([
  ["Dialog", false],
  ["Drawer", true],
])("%s", (_n, drawer) => {
  it("abre com nome e descrição acessíveis e foca o primeiro campo do conteúdo", () => {
    render(<ComDialogo drawer={drawer} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    const d = screen.getByRole("dialog", { name: "Encerrar produção?" });
    expect(d).toHaveAccessibleDescription("Descrição do diálogo.");
    expect(d).toHaveAttribute("aria-modal", "true");
    expect(screen.getByLabelText("Motivo")).toHaveFocus();
  });

  it("Esc fecha e o foco volta ao gatilho", () => {
    const onClose = vi.fn();
    render(<ComDialogo drawer={drawer} onClose={onClose} />);
    const gatilho = screen.getByRole("button", { name: "Abrir" });
    gatilho.focus();
    fireEvent.click(gatilho);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });
    expect(onClose).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(gatilho).toHaveFocus();
  });

  it("Tab fica preso dentro (último → primeiro; Shift+Tab primeiro → último)", () => {
    render(<ComDialogo drawer={drawer} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    const d = screen.getByRole("dialog");
    const fecharX = screen.getByRole("button", { name: "Fechar" });
    const confirmar = screen.getByRole("button", { name: "Confirmar" });
    confirmar.focus();
    fireEvent.keyDown(d, { key: "Tab" });
    expect(fecharX).toHaveFocus();
    fireEvent.keyDown(d, { key: "Tab", shiftKey: true });
    expect(confirmar).toHaveFocus();
  });

  it("botão Fechar (X) chama onClose", () => {
    const onClose = vi.fn();
    render(<ComDialogo drawer={drawer} onClose={onClose} />);
    fireEvent.click(screen.getByRole("button", { name: "Abrir" }));
    fireEvent.click(screen.getByRole("button", { name: "Fechar" }));
    expect(onClose).toHaveBeenCalled();
  });

  it("fechado não renderiza nada", () => {
    render(<ComDialogo drawer={drawer} />);
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});

describe("Tabs (WAI-ARIA)", () => {
  const items = [
    { id: "a", label: "Resumo", content: <p>Painel A</p> },
    { id: "b", label: "Roteiro", content: <p>Painel B</p> },
    { id: "x", label: "Bloqueada", content: <p>X</p>, disabled: true },
    { id: "c", label: "Histórico", content: <p>Painel C</p> },
  ];

  it("papéis, seleção e ligação aba↔painel", () => {
    render(<Tabs label="Detalhe" items={items} />);
    expect(screen.getByRole("tablist", { name: "Detalhe" })).toBeInTheDocument();
    const tabs = screen.getAllByRole("tab");
    expect(tabs[0]).toHaveAttribute("aria-selected", "true");
    expect(tabs[0]).toHaveAttribute("tabindex", "0");
    expect(tabs[1]).toHaveAttribute("tabindex", "-1");
    const painel = screen.getByRole("tabpanel");
    expect(painel).toHaveAccessibleName("Resumo");
    expect(painel).toHaveTextContent("Painel A");
  });

  it("setas, Home e End movem seleção e foco; desabilitada é pulada", () => {
    render(<Tabs label="Detalhe" items={items} />);
    const lista = screen.getByRole("tablist");
    const tab = (n: string) => screen.getByRole("tab", { name: n });
    tab("Resumo").focus();
    fireEvent.keyDown(lista, { key: "ArrowRight" });
    expect(tab("Roteiro")).toHaveFocus();
    expect(tab("Roteiro")).toHaveAttribute("aria-selected", "true");
    fireEvent.keyDown(lista, { key: "ArrowRight" });
    expect(tab("Histórico")).toHaveFocus();
    fireEvent.keyDown(lista, { key: "ArrowRight" });
    expect(tab("Resumo")).toHaveFocus();
    fireEvent.keyDown(lista, { key: "ArrowLeft" });
    expect(tab("Histórico")).toHaveFocus();
    fireEvent.keyDown(lista, { key: "Home" });
    expect(tab("Resumo")).toHaveFocus();
    fireEvent.keyDown(lista, { key: "End" });
    expect(tab("Histórico")).toHaveFocus();
    expect(screen.getByRole("tabpanel")).toHaveTextContent("Painel C");
  });

  it("controlado: avisa onChange e respeita value", () => {
    const fn = vi.fn();
    render(<Tabs label="Detalhe" items={items} value="a" onChange={fn} />);
    fireEvent.click(screen.getByRole("tab", { name: "Roteiro" }));
    expect(fn).toHaveBeenCalledWith("b");
    expect(screen.getByRole("tab", { name: "Resumo" })).toHaveAttribute("aria-selected", "true");
  });
});
