// F1 — a rota protegida da Capacidade só pode ler, com o service_role, as colunas concedidas pela migration
// supabase/pendentes/20261217100000_seguranca_f1_capacidade_service_role.sql. Cliente falso que imita os privilégios
// de PROD depois da F1: qualquer leitura fora deles responde 42501 (como o PostgREST), o que faria a rota dar 500.
import { describe, expect, it } from "vitest";
import type { SupabaseClient } from "@supabase/supabase-js";
import { carregarEntradaPlano } from "@/lib/capacidade/alocacaoServidor";
import { lerCustos, lerCustosFixos } from "@/lib/planejamento/leituras";

// colunas concedidas ao service_role pela F1 (tabelas que antes ele não lia)
const CONCEDIDAS: Record<string, string[]> = {
  categorias: ["id", "nome"],
  configuracoes_empresa: ["id", "dias_uteis", "dias_uteis_semana"],
  fixed_costs: ["id", "descricao", "categoria_id", "valor", "ativo", "created_at"],
};
const SEM_LEITURA = new Set(["variable_entries"]); // continua fechada ao service_role

const FIXOS = [
  { id: "f2", descricao: "Aluguel", valor: "3500.50", ativo: true, categorias: { nome: "Estrutura" } },
  { id: "f1", descricao: "Energia", valor: 1200, ativo: false, categorias: null },
];

// colunas de primeiro nível do select do PostgREST (ignora embeds "tabela(col)")
function colunas(sel: string): string[] {
  let nivel = 0, atual = ""; const out: string[] = [];
  for (const ch of sel.replace(/\s+/g, "")) {
    if (ch === "(") { nivel++; continue; }
    if (ch === ")") { nivel--; continue; }
    if (nivel > 0) continue;
    if (ch === ",") { if (atual) out.push(atual); atual = ""; } else atual += ch;
  }
  if (atual) out.push(atual);
  return out.filter((c) => !sel.replace(/\s+/g, "").includes(`${c}(`)); // embeds (ex.: categorias(nome)) não são colunas
}

function clienteComPrivilegiosF1(registro: { tabela: string; select: string; ordem: string[] }[], dados: Record<string, unknown[]> = {}) {
  const builder = (tabela: string) => {
    const r = { tabela, select: "", ordem: [] as string[] };
    registro.push(r);
    let unico = false;
    const metodos: Record<string, unknown> = {
      select(sl: string) { r.select = sl; return b; },
      order(c: string) { r.ordem.push(c); return b; },
      maybeSingle() { unico = true; return b; }, single() { unico = true; return b; },
      then(ok: (v: unknown) => unknown, falha?: (e: unknown) => unknown) {
        const negado = SEM_LEITURA.has(tabela)
          || (CONCEDIDAS[tabela] && [...colunas(r.select), ...r.ordem].some((c) => !CONCEDIDAS[tabela].includes(c)));
        const linhas = dados[tabela] ?? [];
        const res = negado ? { data: null, error: { code: "42501", message: "permission denied" } } : { data: unico ? (linhas[0] ?? null) : linhas, error: null };
        return Promise.resolve(res).then(ok, falha);
      },
    };
    // qualquer outro filtro do PostgREST (eq, in, range, limit…) só encadeia
    const b: unknown = new Proxy(metodos, { get: (alvo, k: string) => (k in alvo ? alvo[k] : () => b) });
    return b;
  };
  return { from: builder, rpc: (nome: string) => builder(`rpc:${nome}`), schema: () => ({ from: builder }) } as unknown as SupabaseClient;
}

describe("F1 — Capacidade protegida com os privilégios de PROD", () => {
  it("o servidor monta a entrada lendo só as colunas concedidas e nunca os custos variáveis", async () => {
    const registro: { tabela: string; select: string; ordem: string[] }[] = [];
    const admin = clienteComPrivilegiosF1(registro, { fixed_costs: FIXOS });
    const usuario = clienteComPrivilegiosF1([]);
    const entrada = await carregarEntradaPlano(admin, usuario);
    expect(registro.some((r) => r.tabela === "variable_entries")).toBe(false);
    for (const r of registro.filter((x) => CONCEDIDAS[x.tabela])) {
      for (const c of [...colunas(r.select), ...r.ordem]) expect(CONCEDIDAS[r.tabela], `${r.tabela}.${c}`).toContain(c);
    }
    expect(entrada.fixedCosts).toEqual([
      { id: "f2", descricao: "Aluguel", categoria: "Estrutura", valor: 3500.5, ativo: true },
      { id: "f1", descricao: "Energia", categoria: "", valor: 1200, ativo: false },
    ]);
  });

  it("lerCustosFixos devolve exatamente os custos fixos de lerCustos (mesma consulta e conversão da tela do admin)", async () => {
    const tudo = { fixed_costs: FIXOS, variable_entries: [{ id: "v1", mes: "2026-12-01", descricao: "x", valor: 1, categorias: null }] };
    const semRestricao = { from: (t: string) => clienteComPrivilegiosF1([], tudo).from(t === "variable_entries" ? "variable_entries_livre" : t) } as unknown as SupabaseClient;
    const fake = clienteComPrivilegiosF1([], { ...tudo, variable_entries_livre: tudo.variable_entries });
    const viaTela = await lerCustos(semRestricao);
    const viaServidor = await lerCustosFixos(fake);
    expect(viaTela).not.toBeNull();
    expect(viaServidor).toEqual(viaTela!.fixedCosts);
  });

  it("se o privilégio faltar (ex.: F1 revertida), a leitura falha — nunca calcula com custo zerado", async () => {
    const negado = { from: () => clienteComPrivilegiosF1([]).from("variable_entries") } as unknown as SupabaseClient;
    expect(await lerCustosFixos(negado)).toBeNull();
    await expect(carregarEntradaPlano(negado, clienteComPrivilegiosF1([]))).rejects.toThrow("leitura incompleta");
  });
});
