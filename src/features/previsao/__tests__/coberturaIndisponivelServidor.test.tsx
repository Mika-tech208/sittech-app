// Defeito (Fase 5): "Analisar cobertura" derrubava a Previsão semanal nas semanas do produto único (>= 09/11/2026).
// A rota /api/escala/simular-cobertura responde { ok: true, indisponivel: true, mensagem } quando a SEMANA está no modo
// produto único (planejamento ou operacional) — mesmo que nenhum item da semana seja o produto único. A tela só esconde o
// bloco quando algum ITEM tem rotas alternativas; nos outros casos tratava a resposta como SimulacaoCobertura e
// `analise.adicional.find` lançava TypeError (tela inteira cai). Aqui a rota é simulada no `fetch` (o cliente real roda).
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import type { PrevisaoItem, Produto } from "@/types/domain";
import { MENSAGEM_INDICADOR_INDISPONIVEL } from "@/features/produto-canonico/indicadores";

let wip = false;
vi.mock("@/hooks/useWipModo", () => ({ useWipModo: () => wip }));
vi.mock("@/services/supabase-client", () => ({
  supabase: { auth: { getSession: async () => ({ data: { session: { access_token: "tok" } } }) } },
}));

import CoberturaEquipe from "@/features/previsao/components/CoberturaEquipe";

const mt = { m1: 1, m2: 1, m3: 1, t1: 1, t2: 1, t3: 1 };
// produto LINEAR comum (não é o produto único): a tela não tem como saber, pelos itens, que a semana está no modo produto único
const caixa = { id: "p-caixa", nome: "Caixa", referencia: "", valorUnitario: 1, ativo: true, prioridade: "media", roteiro: [{ id: "e1", operacao: "Cortar", metas: mt, maquinasIds: ["mx"] }, { id: "e2", operacao: "Embalar", metas: mt, maquinasIds: ["mx"] }] } as Produto;
const item: PrevisaoItem = { id: "i1", produtoId: "p-caixa", produtoNome: "Caixa", valorUnitario: 1, quantidade: 100, maquinasPorEtapa: { e1: ["mx"], e2: ["mx"] } };

const props = { semanaInicio: "2026-12-07", itens: [item], modoSimulacao: false, salvando: false, onSalvarAdicional: async () => true, produtos: [caixa], modelosRotas: [] };

function respostaDaRota(corpo: unknown, status = 200) {
  return vi.fn(async () => new Response(JSON.stringify(corpo), { status, headers: { "Content-Type": "application/json" } }));
}

describe("Cobertura da equipe × resposta 'indisponível' do servidor", () => {
  const fetchOriginal = globalThis.fetch;
  let erroConsole: ReturnType<typeof vi.spyOn>;
  beforeEach(() => { erroConsole = vi.spyOn(console, "error").mockImplementation(() => undefined); });
  afterEach(() => { globalThis.fetch = fetchOriginal; erroConsole.mockRestore(); wip = false; });

  for (const modoWip of [false, true]) {
    it(`semana no modo produto único com itens lineares (WIP ${modoWip ? "ativo" : "desligado"}): mostra a mensagem, sem derrubar a tela`, async () => {
      wip = modoWip;
      globalThis.fetch = respostaDaRota({ ok: true, indisponivel: true, mensagem: MENSAGEM_INDICADOR_INDISPONIVEL }) as unknown as typeof fetch;
      render(<CoberturaEquipe {...props} />);
      await act(async () => { fireEvent.click(screen.getByText("Analisar cobertura")); });
      await waitFor(() => expect(screen.getByTestId("cobertura-indisponivel").textContent).toContain(MENSAGEM_INDICADOR_INDISPONIVEL));
      // nenhum número inventado: sem cartões, sem "100%", sem coluna Absorvido
      expect(screen.queryByText("Absorvido")).toBeNull();
      expect(screen.queryByText(/100%/)).toBeNull();
      expect(globalThis.fetch).toHaveBeenCalledTimes(1);
    });
  }

  it("ao trocar de semana a mensagem do servidor é descartada e o botão volta", async () => {
    globalThis.fetch = respostaDaRota({ ok: true, indisponivel: true, mensagem: MENSAGEM_INDICADOR_INDISPONIVEL }) as unknown as typeof fetch;
    const { rerender } = render(<CoberturaEquipe {...props} />);
    await act(async () => { fireEvent.click(screen.getByText("Analisar cobertura")); });
    await waitFor(() => expect(screen.getByTestId("cobertura-indisponivel")).toBeTruthy());
    rerender(<CoberturaEquipe {...props} semanaInicio="2026-10-26" />);
    await waitFor(() => expect(screen.queryByTestId("cobertura-indisponivel")).toBeNull());
    expect(screen.getByText("Analisar cobertura")).toBeTruthy();
  });

  it("erro do servidor continua aparecendo como erro (não como indisponível)", async () => {
    globalThis.fetch = respostaDaRota({ erro: "Falha ao simular a cobertura." }, 500) as unknown as typeof fetch;
    render(<CoberturaEquipe {...props} />);
    await act(async () => { fireEvent.click(screen.getByText("Analisar cobertura")); });
    await waitFor(() => expect(screen.getByText("Falha ao simular a cobertura.")).toBeTruthy());
    expect(screen.queryByTestId("cobertura-indisponivel")).toBeNull();
  });

  // Fase 9: rede caída e resposta 200 que não é simulação (proxy/portal de rede) — erro explicado, botão livre, tela de pé
  const casosFalha: [string, () => Promise<Response>, RegExp][] = [
    ["falha de rede (fetch rejeitado)", async () => { throw new TypeError("Failed to fetch"); }, /Sem conexão com o servidor/],
    ["200 com página HTML", async () => new Response("<html>portal</html>", { status: 200, headers: { "Content-Type": "text/html" } }), /Resposta inesperada do servidor/],
    ["200 com JSON incompleto", async () => new Response(JSON.stringify({ ok: true }), { status: 200, headers: { "Content-Type": "application/json" } }), /Resposta inesperada do servidor/],
  ];
  for (const modoWip of [false, true]) {
    for (const [nome, resp, msg] of casosFalha) {
      it(`${nome} (WIP ${modoWip ? "ativo" : "desligado"}): erro explicado, sem derrubar a tela nem travar em "Analisando…"`, async () => {
        wip = modoWip;
        globalThis.fetch = vi.fn(resp) as unknown as typeof fetch;
        render(<CoberturaEquipe {...props} />);
        await act(async () => { fireEvent.click(screen.getByText("Analisar cobertura")); });
        await waitFor(() => expect(screen.getByText(msg)).toBeTruthy());
        expect(screen.queryByText("Analisando…")).toBeNull();
        expect(screen.getByText("Analisar cobertura")).toBeTruthy();
        expect(screen.queryByTestId("cobertura-indisponivel")).toBeNull();
        expect(screen.queryByText(/100%/)).toBeNull();
      });
    }
  }
});
