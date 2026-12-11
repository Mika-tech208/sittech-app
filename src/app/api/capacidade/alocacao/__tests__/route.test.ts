import { describe, it, expect, vi, beforeEach } from "vitest";

const auth = vi.fn();
const calcular = vi.fn();
vi.mock("@/features/intelligence/auth", () => ({ autenticarRequisicaoIntelligence: (r: Request) => auth(r) }));
vi.mock("@/lib/supabase-admin", () => ({ criarClienteAdmin: () => ({}) }));
vi.mock("@/lib/capacidade/alocacaoServidor", () => ({ calcularAlocacaoProtegida: (...a: unknown[]) => calcular(...a) }));
import { POST } from "@/app/api/capacidade/alocacao/route";

const req = (body: unknown) => new Request("http://x/api/capacidade/alocacao", { method: "POST", body: JSON.stringify(body) });
const usuario = (permissoes: string[], papel: "admin" | "usuario" = "usuario") => ({ supabaseAsUser: {}, usuario: { id: "u", nome: "n", papel, ativo: true, permissoes } });

describe("A3 — POST /api/capacidade/alocacao", () => {
  beforeEach(() => { auth.mockReset(); calcular.mockReset(); });

  it("sem login ou sem a permissão capacidade: 403, sem calcular", async () => {
    auth.mockResolvedValueOnce(null);
    expect((await POST(req({ semana_inicio: "2026-11-02" }))).status).toBe(403);
    auth.mockResolvedValueOnce(usuario(["financeiro", "previsao"]));
    const r = await POST(req({ semana_inicio: "2026-11-02" }));
    expect(r.status).toBe(403);
    expect(calcular).not.toHaveBeenCalled();
  });

  it("com capacidade: devolve a resposta protegida, sem cache", async () => {
    auth.mockResolvedValueOnce(usuario(["capacidade"]));
    calcular.mockResolvedValueOnce({ indisponivel: false, resultados: [], usoPorOperacao: [], resumo: { atendidos: [], comDeficit: [], operacoesComSobra: [] } });
    const r = await POST(req({ semana_inicio: "2026-11-02" }));
    expect(r.status).toBe(200);
    expect(r.headers.get("cache-control")).toBe("private, no-store, max-age=0");
    expect(r.headers.get("vary")).toBe("Authorization");
    expect(await r.json()).toMatchObject({ ok: true, indisponivel: false });
    expect(calcular.mock.calls[0][2]).toBe("2026-11-02");
  });

  it("semana inválida: 400", async () => {
    auth.mockResolvedValueOnce(usuario(["capacidade"]));
    expect((await POST(req({ semana_inicio: "02/11/2026" }))).status).toBe(400);
  });

  it("falha interna: 500 com mensagem genérica, sem conteúdo do erro na resposta nem no log", async () => {
    auth.mockResolvedValueOnce(usuario(["capacidade"]));
    calcular.mockRejectedValueOnce(new Error("preço 12,34 do produto X"));
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const r = await POST(req({ semana_inicio: "2026-11-02" }));
    expect(r.status).toBe(500);
    const corpo = JSON.stringify(await r.json());
    expect(corpo).not.toContain("12,34");
    expect(r.headers.get("cache-control")).toContain("no-store");
    expect(JSON.stringify(log.mock.calls)).not.toContain("12,34");
    log.mockRestore();
  });
});
