import { describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { caminhoImagemProduto, dimensoesReduzidas, validarArquivoImagem } from "../imagem";
import ImagemProduto from "../components/ImagemProduto";
import CampoImagemProduto, { type EscolhaImagem } from "../components/CampoImagemProduto";

describe("foto do produto — regras", () => {
  it("aceita JPG/PNG/WebP até 15 MB; recusa outros tipos e arquivo grande", () => {
    expect(validarArquivoImagem({ type: "image/jpeg", size: 2_000_000 })).toBeNull();
    expect(validarArquivoImagem({ type: "image/webp", size: 10 })).toBeNull();
    expect(validarArquivoImagem({ type: "application/pdf", size: 10 })).toContain("JPG, PNG ou WebP");
    expect(validarArquivoImagem({ type: "image/png", size: 16 * 1024 * 1024 })).toContain("muito grande");
  });
  it("caminho no bucket: pasta do produto + instante + extensão do tipo gerado", () => {
    expect(caminhoImagemProduto("p1", "image/webp", 123)).toBe("p1/123.webp");
    expect(caminhoImagemProduto("p1", "image/jpeg", 123)).toBe("p1/123.jpg");
  });
  it("reduz mantendo a proporção, sem ampliar foto pequena", () => {
    expect(dimensoesReduzidas(4000, 3000)).toEqual({ largura: 800, altura: 600 });
    expect(dimensoesReduzidas(1000, 2000)).toEqual({ largura: 400, altura: 800 });
    expect(dimensoesReduzidas(640, 480)).toEqual({ largura: 640, altura: 480 });
  });
});

describe("ImagemProduto (lista)", () => {
  it("sem foto: quadro neutro; com foto: miniatura que amplia ao clicar e fecha com Esc", () => {
    const { rerender } = render(<ImagemProduto nome="Conector 1" />);
    expect(screen.getByTestId("sem-imagem")).toBeTruthy();
    rerender(<ImagemProduto nome="Conector 1" url="https://x/foto.webp" />);
    fireEvent.click(screen.getByTitle("Ver foto"));
    expect(screen.getByTestId("visualizador-imagem")).toBeTruthy();
    fireEvent.keyDown(window, { key: "Escape" });
    expect(screen.queryByTestId("visualizador-imagem")).toBeNull();
  });
  it("foto ampliada: modal com nome, botão Fechar foto focado e foco devolvido à miniatura", () => {
    render(<ImagemProduto nome="Conector 1" url="https://x/foto.webp" />);
    const miniatura = screen.getByTitle("Ver foto");
    miniatura.focus();
    fireEvent.click(miniatura);
    const dialogo = screen.getByTestId("visualizador-imagem");
    expect(dialogo.getAttribute("aria-modal")).toBe("true");
    expect(dialogo.getAttribute("aria-label")).toBe("Foto de Conector 1");
    expect(dialogo.querySelector("figcaption")?.textContent).toContain("Conector 1");
    const fechar = screen.getByRole("button", { name: "Fechar foto" });
    expect(document.activeElement).toBe(fechar);
    fireEvent.click(fechar);
    expect(screen.queryByTestId("visualizador-imagem")).toBeNull();
    expect(document.activeElement).toBe(miniatura);
  });
});

describe("CampoImagemProduto (formulário)", () => {
  it("escolher uma foto válida guarda a escolha (nada é enviado aqui); tipo inválido mostra erro", () => {
    vi.stubGlobal("URL", Object.assign(URL, { createObjectURL: () => "blob:x", revokeObjectURL: () => {} }));
    const onEscolha = vi.fn();
    const escolha: EscolhaImagem = { tipo: "manter" };
    render(<CampoImagemProduto escolha={escolha} onEscolha={onEscolha} />);
    const input = screen.getByTestId("arquivo-imagem") as HTMLInputElement;
    const foto = new File(["x"], "foto.jpg", { type: "image/jpeg" });
    fireEvent.change(input, { target: { files: [foto] } });
    expect(onEscolha).toHaveBeenCalledWith({ tipo: "nova", arquivo: foto });
    fireEvent.change(input, { target: { files: [new File(["x"], "a.pdf", { type: "application/pdf" })] } });
    expect(screen.getByRole("alert").textContent).toContain("JPG, PNG ou WebP");
    expect(onEscolha).toHaveBeenCalledTimes(1);
  });
  it("com foto atual: oferece trocar e tirar", () => {
    const onEscolha = vi.fn();
    render(<CampoImagemProduto urlAtual="https://x/f.webp" escolha={{ tipo: "manter" }} onEscolha={onEscolha} />);
    fireEvent.click(screen.getByText("Tirar foto"));
    expect(onEscolha).toHaveBeenCalledWith({ tipo: "remover" });
    expect(screen.getByText("Trocar foto")).toBeTruthy();
  });
});
