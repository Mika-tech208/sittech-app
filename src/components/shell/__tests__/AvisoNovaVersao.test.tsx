import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, act } from "@testing-library/react";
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

afterEach(() => vi.unstubAllGlobals());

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
});
