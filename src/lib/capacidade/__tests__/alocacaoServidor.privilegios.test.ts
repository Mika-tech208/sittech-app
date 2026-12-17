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
  funcionario_custos: ["id", "funcionario_id", "descricao", "valor"],
};
// Relações que o service_role NÃO lê em PROD (leitura só-leitura de 17/12, idêntica no DEV hospedado), fora as da F1.
// Ler qualquer uma delas — direto OU embutida num select (ex.: funcionarios(..., funcionario_custos(...))) — dá 42501.
const SEM_LEITURA = new Set([
  "apontamento_paradas", "apontamento_producao_historico", "apontamento_regularizacao_historica", "apontamentos_producao",
  "faturamentos", "funcionarios_elegibilidade", "funcionarios_exclusoes_log", "intelligence_audit_log", "jornada_oficial_ausencias",
  "receitas", "regularizacao_historica_datas", "variable_entries",
]);

const FIXOS = [
  { id: "f2", descricao: "Aluguel", valor: "3500.50", ativo: true, categorias: { nome: "Estrutura" } },
  { id: "f1", descricao: "Energia", valor: 1200, ativo: false, categorias: null },
];

// select do PostgREST -> [tabela, colunas de primeiro nível] para a tabela principal e cada embed "tabela(col, ...)"
function leituras(tabela: string, sel: string): [string, string[]][] {
  const s = sel.replace(/\s+/g, ""); const out: [string, string[]][] = []; const cols: string[] = [];
  let i = 0, atual = "";
  while (i < s.length) {
    const ch = s[i];
    if (ch === "(") { // embed: acha o fechamento e desce
      let nivel = 1, j = i + 1;
      while (nivel > 0) { if (s[j] === "(") nivel++; if (s[j] === ")") nivel--; j++; }
      out.push(...leituras(atual, s.slice(i + 1, j - 1))); atual = ""; i = j; continue;
    }
    if (ch === ",") { if (atual) cols.push(atual); atual = ""; } else atual += ch;
    i++;
  }
  if (atual) cols.push(atual);
  return [[tabela, cols], ...out];
}
const negado = (tabela: string, sel: string, ordem: string[]) =>
  leituras(tabela, sel || "*").some(([t, cols], k) => SEM_LEITURA.has(t)
    || (CONCEDIDAS[t] && [...cols, ...(k === 0 ? ordem : [])].some((c) => !CONCEDIDAS[t].includes(c))));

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
        const linhas = dados[tabela] ?? [];
        const res = negado(tabela, r.select, r.ordem) ? { data: null, error: { code: "42501", message: "permission denied" } } : { data: unico ? (linhas[0] ?? null) : linhas, error: null };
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
    for (const r of registro) expect(negado(r.tabela, r.select, r.ordem), `${r.tabela}: ${r.select}`).toBe(false);
    expect(registro.some((r) => r.select.includes("funcionario_custos("))).toBe(true); // custo de pessoal entra no custo/hora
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

  it("o modelo de privilégios reconhece embeds proibidos (o que deixou o F1 passar despercebido)", () => {
    expect(negado("funcionarios", "id, nome, funcionario_custos(id, descricao, valor)", [])).toBe(false);
    expect(negado("funcionarios", "id, funcionario_custos(id, created_at)", [])).toBe(true);
    expect(negado("fixed_costs", "id, valor, categorias(nome)", ["created_at", "id"])).toBe(false);
    expect(negado("fixed_costs", "*", [])).toBe(true);
    expect(negado("previsoes", "id, apontamentos_producao(id)", [])).toBe(true);
  });

  it("se o privilégio faltar (ex.: F1 revertida), a leitura falha — nunca calcula com custo zerado", async () => {
    const negado = { from: () => clienteComPrivilegiosF1([]).from("variable_entries") } as unknown as SupabaseClient;
    expect(await lerCustosFixos(negado)).toBeNull();
    await expect(carregarEntradaPlano(negado, clienteComPrivilegiosF1([]))).rejects.toThrow("leitura incompleta");
  });
});
