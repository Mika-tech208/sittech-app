// Defeito (Fase 5): Histórico semanal mostrava "—" em semanas com apontado real quando havia mais de 6 semanas.
// Causa comprovada: a consulta de UMA semana falhava (no ambiente isolado: net::ERR_FAILED por CORS no 2º lote) e o hook
// ENGOLIA o erro — a semana simplesmente sumia do mapa, sem nova tentativa e sem aviso, igual a "ainda carregando".
// Também: uma atualização periódica que falhasse apagava o valor já carregado, e uma exceção derrubava o histórico inteiro.
// Aqui o `supabase.rpc` é simulado por semana; o cálculo do apontado real é o de verdade.
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

type Resp = { data: unknown; error: unknown };
const respostas = new Map<string, Array<Resp | "lança">>(); // fila por semana; vazia => sucesso sem linhas
const chamadas: string[] = [];
vi.mock("@/services/supabase-client", () => ({
  supabase: {
    rpc: vi.fn(async (_nome: string, args: { p_semana_inicio: string }) => {
      const s = args.p_semana_inicio;
      chamadas.push(s);
      const r = respostas.get(s)?.shift();
      if (r === "lança") throw new Error("Failed to fetch");
      return r ?? { data: LINHAS, error: null };
    }),
  },
}));

import { useApontadoRealSemanas } from "@/hooks/useApontadoRealSemana";

// 1 produto, 1 etapa (é a última), 500 boas
const LINHAS = [{ produto_id: "p1", etapa_id: "e1", operacao_id: "o1", quantidade_boa: 500, n_apontamentos: 2, etapa_ordem: 1, etapa_operacao_id: "o1", ultima_ordem: 1, n_na_ultima_ordem: 1, ultima_operacao_id: "o1" }];
const ERRO: Resp = { data: null, error: { message: "TypeError: Failed to fetch" } };
const SEMANAS = ["2026-10-26", "2026-11-02", "2026-11-09", "2026-11-16", "2026-11-23", "2026-11-30", "2026-12-07", "2026-12-14"];

afterEach(() => { respostas.clear(); chamadas.length = 0; });
const ESPERA = { timeout: 5000 }; // as novas tentativas esperam 0,4 s + 1,2 s

describe("useApontadoRealSemanas (Histórico semanal)", () => {
  it("falha passageira no 2º lote (7ª e 8ª semanas): nova tentativa e as 8 semanas chegam", async () => {
    respostas.set("2026-12-07", [ERRO]);
    respostas.set("2026-12-14", [ERRO]);
    const { result } = renderHook(() => useApontadoRealSemanas(true, SEMANAS));
    await waitFor(() => expect(result.current.mapas.size).toBe(8), ESPERA);
    expect(result.current.mapas.get("2026-12-14")?.get("p1")?.apontadoReal).toBe(500);
    expect(result.current.falhas.size).toBe(0);
  });

  it("semana que continua falhando fica marcada como FALHA (nunca vira zero) e as demais aparecem", async () => {
    respostas.set("2026-12-07", [ERRO, ERRO, ERRO]);
    const { result } = renderHook(() => useApontadoRealSemanas(true, SEMANAS));
    await waitFor(() => expect(result.current.mapas.size).toBe(7), ESPERA);
    expect(chamadas.filter((s) => s === "2026-12-07")).toHaveLength(3); // 1 + 2 novas tentativas
    expect(result.current.mapas.has("2026-12-07")).toBe(false);
    expect([...result.current.falhas]).toEqual(["2026-12-07"]);
  });

  it("exceção numa semana não derruba as outras", async () => {
    respostas.set("2026-11-09", ["lança", "lança", "lança"]);
    const { result } = renderHook(() => useApontadoRealSemanas(true, SEMANAS));
    await waitFor(() => expect(result.current.mapas.size).toBe(7), ESPERA);
    expect([...result.current.falhas]).toEqual(["2026-11-09"]);
  });

  it("semana sem apontamento é AUSÊNCIA LEGÍTIMA: mapa vazio (realizado 0), não falha", async () => {
    respostas.set("2026-12-14", [{ data: [], error: null }]);
    const { result } = renderHook(() => useApontadoRealSemanas(true, SEMANAS));
    await waitFor(() => expect(result.current.mapas.size).toBe(8), ESPERA);
    expect(result.current.mapas.get("2026-12-14")?.size).toBe(0);
    expect(result.current.falhas.size).toBe(0);
  });

  it("atualização periódica que falha mantém o valor já carregado da semana", async () => {
    const { result } = renderHook(() => useApontadoRealSemanas(true, SEMANAS));
    await waitFor(() => expect(result.current.mapas.size).toBe(8), ESPERA);
    respostas.set("2026-10-26", [ERRO, ERRO, ERRO]);
    const antes = chamadas.length;
    Object.defineProperty(document, "visibilityState", { configurable: true, get: () => "visible" });
    await act(async () => { window.dispatchEvent(new Event("focus")); });
    await waitFor(() => expect(chamadas.length).toBeGreaterThanOrEqual(antes + 8), ESPERA);
    await waitFor(() => expect(result.current.falhas.has("2026-10-26")).toBe(true), ESPERA);
    expect(result.current.mapas.get("2026-10-26")?.get("p1")?.apontadoReal).toBe(500);
  });
});
