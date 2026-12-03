import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import EstimativaIndisponivel from "../components/EstimativaIndisponivel";
import { formatarDecimalBR, formatarPercentualBR } from "../components/formatoBR";
import { MENSAGEM_INDICADOR_INDISPONIVEL } from "@/features/produto-canonico/indicadores";

describe("Visão geral — refinamentos 02/12 (só apresentação)", () => {
  it("selo compacto mantém a mensagem original integral ligada por aria-describedby", () => {
    render(<EstimativaIndisponivel />);
    const selo = screen.getByRole("button", { name: "Estimativa indisponível" });
    const id = selo.getAttribute("aria-describedby");
    expect(id).toBeTruthy();
    expect(document.getElementById(id!)?.textContent).toBe(MENSAGEM_INDICADOR_INDISPONIVEL);
    expect(selo).toHaveAttribute("data-indicador-indisponivel");
  });

  it("foco abre, Esc fecha; clique de teclado/mouse mantém aberto", () => {
    render(<EstimativaIndisponivel />);
    const selo = screen.getByRole("button", { name: "Estimativa indisponível" });
    const dica = document.getElementById(selo.getAttribute("aria-describedby")!)!;
    expect(dica).toHaveAttribute("data-open", "false");
    fireEvent.focus(selo);
    expect(dica).toHaveAttribute("data-open", "true");
    fireEvent.keyDown(selo, { key: "Escape" });
    expect(dica).toHaveAttribute("data-open", "false");
    fireEvent.click(selo);
    expect(dica).toHaveAttribute("data-open", "true");
    fireEvent.blur(selo);
    expect(dica).toHaveAttribute("data-open", "false");
  });

  it("toque alterna (abre/fecha) mesmo com o foco emulado antes do clique", () => {
    render(<EstimativaIndisponivel />);
    const selo = screen.getByRole("button", { name: "Estimativa indisponível" });
    const dica = document.getElementById(selo.getAttribute("aria-describedby")!)!;
    fireEvent.pointerDown(selo, { pointerType: "touch" });
    fireEvent.focus(selo);
    fireEvent.click(selo);
    expect(dica).toHaveAttribute("data-open", "true");
    fireEvent.pointerDown(selo, { pointerType: "touch" });
    fireEvent.click(selo);
    expect(dica).toHaveAttribute("data-open", "false");
  });

  it("percentual com vírgula decimal, mesmo arredondamento e mesmo N/A", () => {
    expect(formatarPercentualBR(101.24)).toBe("101,2%");
    expect(formatarPercentualBR(105.5)).toBe("105,5%");
    expect(formatarPercentualBR(0)).toBe("0,0%");
    expect(formatarPercentualBR(null)).toBe("N/A");
    expect(formatarPercentualBR(Number.NaN)).toBe("N/A");
    expect(formatarDecimalBR(12.46)).toBe("12,5");
  });
});
