import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act, fireEvent } from "@testing-library/react";
import AvisoNovaVersao, { versaoMudou } from "../AvisoNovaVersao";

function respostas(...versoes: Array<string | Error>) {
  const fila = [...versoes];
  return vi.fn(async () => {
    const v = fila.length > 1 ? fila.shift()! : fila[0];
    if (v instanceof Error) throw v;
    return new Response(JSON.stringify({ versao: v }), { status: 200 });
  });
}

async function voltarParaAba() {
  await act(async () => {
    document.dispatchEvent(new Event("visibilitychange"));
    await Promise.resolve();
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
  document.body.innerHTML = "";
});

function stubReload() {
  const reload = vi.fn();
  vi.stubGlobal("location", { ...window.location, reload });
  return reload;
}

describe("AvisoNovaVersao", () => {
  it("versaoMudou só com as duas versões conhecidas e diferentes", () => {
    expect(versaoMudou("a", "b")).toBe(true);
    expect(versaoMudou("a", "a")).toBe(false);
    expect(versaoMudou(null, "b")).toBe(false);
    expect(versaoMudou("a", null)).toBe(false);
  });

  it("não mostra nada enquanto a versão é a mesma", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v1"));
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("pede para recarregar quando a versão publicada muda", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2"));
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    expect(await screen.findByRole("status")).toHaveTextContent("O Sittech foi atualizado");
    expect(screen.getByRole("button", { name: "Recarregar" })).toBeInTheDocument();
  });

  it("falha de rede não gera aviso", async () => {
    vi.stubGlobal("fetch", respostas("v1", new Error("offline")));
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("Recarregar sem nada digitado recarrega direto", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2"));
    const reload = stubReload();
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    fireEvent.click(await screen.findByRole("button", { name: "Recarregar" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("com campo digitado na tela, pede confirmação antes de recarregar", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2"));
    const reload = stubReload();
    const campo = document.createElement("input");
    document.body.appendChild(campo);
    await act(async () => { render(<AvisoNovaVersao />); });
    campo.value = "120";
    fireEvent.input(campo);
    await voltarParaAba();
    fireEvent.click(await screen.findByRole("button", { name: "Recarregar" }));
    expect(reload).not.toHaveBeenCalled();
    expect(screen.getByRole("status")).toHaveTextContent("ainda não foram gravadas");
    fireEvent.click(screen.getByRole("button", { name: "Voltar e gravar" }));
    expect(reload).not.toHaveBeenCalled();
    // depois de gravar, o formulário sai da tela: recarrega sem perguntar
    campo.remove();
    fireEvent.click(screen.getByRole("button", { name: "Recarregar" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("'Recarregar mesmo assim' recarrega mesmo com campo digitado", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2"));
    const reload = stubReload();
    const campo = document.createElement("textarea");
    document.body.appendChild(campo);
    await act(async () => { render(<AvisoNovaVersao />); });
    campo.value = "observação";
    fireEvent.input(campo);
    await voltarParaAba();
    fireEvent.click(await screen.findByRole("button", { name: "Recarregar" }));
    fireEvent.click(screen.getByRole("button", { name: "Recarregar mesmo assim" }));
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it("'Depois' esconde o aviso, e ele volta na próxima conferência", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2"));
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    fireEvent.click(await screen.findByRole("button", { name: "Depois" }));
    expect(screen.queryByRole("status")).toBeNull();
    await voltarParaAba();
    expect(await screen.findByRole("status")).toBeInTheDocument();
  });

  it("nunca recarrega sozinho", async () => {
    vi.stubGlobal("fetch", respostas("v1", "v2", "v3"));
    const reload = stubReload();
    await act(async () => { render(<AvisoNovaVersao />); });
    await voltarParaAba();
    await voltarParaAba();
    expect(reload).not.toHaveBeenCalled();
  });
});
