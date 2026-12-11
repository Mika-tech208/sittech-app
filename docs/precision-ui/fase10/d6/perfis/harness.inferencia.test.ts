// D6 — inferência (Fase 10). Mede quanto a ALOCAÇÃO (só quantidades) e a ORDEM revelam da ordem de lucro/hora.
// Para cada semana, testa TODAS as ordens possíveis dos itens no mesmo motor e conta quantas reproduzem exatamente a alocação do admin.
// Base: SOMENTE LEITURA num banco LOCAL (cópia própria com etapas 1–3 + V15-1 + V15-4 + perfis sintéticos).
// Para cada perfil, os MESMOS hooks da tela Capacidade/Previsão rodam com o JWT `authenticated` daquele usuário (RLS e views de
// preço reais), e a prioridade da alocação é escolhida exatamente como a tela: verPreco = podeVerPrecoVenda(usuario).
// Variantes da prioridade para quem não vê preço: "tela" (hoje: prioridadeNeutra) e "servidor" (ordem calculada como service_role
// por prioridadeServidor.ts, só ids). Copiado para src/__d6__/ só para rodar. Saída SEM valores em R$ (só quantidades, ordens e hashes).
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import crypto from "node:crypto";
import { renderHook, waitFor } from "@testing-library/react";

vi.mock("@/services/supabase-client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const supabase = createClient("http://127.0.0.1:54332", "x", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (u: RequestInfo | URL, i?: RequestInit) => {
        const h = new Headers(i?.headers);
        const jwt = (globalThis as { __d6jwt?: string }).__d6jwt as string;
        h.set("Authorization", `Bearer ${jwt}`); h.set("apikey", jwt);
        return fetch(String(u).replace("/rest/v1", ""), { ...i, headers: h });
      },
    },
  });
  return { supabase };
});

import { createClient } from "@supabase/supabase-js";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { usePrevisoes } from "@/hooks/usePrevisoes";
import { useCustos } from "@/hooks/useCustos";
import { useModelosRotasAlternativas } from "@/hooks/useModelosRotasAlternativas";
import { calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, calcularHorasPorMaquinaSemana } from "@/lib/calculations/periodos";
import { calcularCustoHoraEOperacoes, calcularMargemProduto } from "@/features/custo-hora/calculations";
import { resolverDiasProdutivos } from "@/features/capacidade/diasEEquipe";
import { selecionarSemana } from "@/features/capacidade/selectors";
import { calcularItensSemanaAgregados, calcularCapacidadeInicialPorMaquina, calcularAlocacaoSemanal, prioridadeNeutra, calcularAnaliseCapacidadeSemanal, calcularCapacidadeMaximaSemana, calcularObservacoesSetup } from "@/features/capacidade/calculations";
import { ehIndisponivel, indicadorOuIndisponivel } from "@/features/produto-canonico/indicadores";
import { capacidadeProdutoUnico } from "@/features/produto-canonico/capacidadeRotas";
import { temPermissao } from "@/lib/permissoes";
import { podeVerPrecoVenda } from "@/lib/precoVenda";
import { carregarDadosPrioridade, ordemPrioridade } from "./prioridadeServidor";
import type { Produto } from "@/types/domain";

const seg = fs.readFileSync(process.env.D6_SEGREDO as string, "utf8").trim();
const b64u = (b: string) => Buffer.from(b).toString("base64url");
const assinar = (p: object) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const c = b64u(JSON.stringify({ iss: "d6-local", iat: 0, exp: 4102444800, ...p })); return `${h}.${c}.${crypto.createHmac("sha256", seg).update(`${h}.${c}`).digest("base64url")}`; };
const SERVICE = assinar({ role: "service_role" });
const sha = (o: unknown) => crypto.createHash("sha256").update(JSON.stringify(o)).digest("hex").slice(0, 16);
const toNumber = (v: unknown) => Number(v ?? 0) || 0;
const prioridadePorOrdem = (ordem: readonly string[]) => { const pos = new Map(ordem.map((id, i) => [id, ordem.length - i])); return (p: Produto) => pos.get(p.id) ?? 0; };

type Perfil = { nome: string; sub: string; papel: "admin" | "usuario"; permissoes: string[] };
const PERFIS: Perfil[] = [
  { nome: "admin", sub: "00000000-0000-4000-8000-000000002001", papel: "admin", permissoes: [] },
  { nome: "capac-fin-custohora", sub: "00000000-0000-4000-8000-000000002002", papel: "usuario", permissoes: ["capacidade", "custo_hora", "financeiro"] },
  { nome: "capac-financeiro", sub: "00000000-0000-4000-8000-000000002003", papel: "usuario", permissoes: ["capacidade", "financeiro"] },
  { nome: "capac-previsao", sub: "00000000-0000-4000-8000-000000002004", papel: "usuario", permissoes: ["capacidade", "previsao"] },
  { nome: "operador", sub: "00000000-0000-4000-8000-000000002005", papel: "usuario", permissoes: ["ausencias_funcionarios", "producao_real_apontamento", "producao_real_apontamentos_realizados", "producao_real_ocorrencias"] },
  { nome: "so-capacidade", sub: "00000000-0000-4000-8000-000000002006", papel: "usuario", permissoes: ["capacidade"] },
  { nome: "so-financeiro", sub: "00000000-0000-4000-8000-000000002007", papel: "usuario", permissoes: ["financeiro"] },
  { nome: "so-previsao", sub: "00000000-0000-4000-8000-000000002008", papel: "usuario", permissoes: ["previsao"] },
];

async function esperar<T>(fn: () => T): Promise<T> {
  const r = renderHook(fn);
  await waitFor(() => expect((r.result.current as { loading?: boolean }).loading).toBe(false), { timeout: 60000 });
  return r.result.current;
}
const perms = <T,>(a: T[]): T[][] => (a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((r) => [x, ...r])));
const lg2fat = (n: number) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log2(i); return s; };

describe("D6 inferência", () => {
  it("ordens compatíveis com a alocação", async () => {
    (globalThis as { __d6jwt?: string }).__d6jwt = assinar({ role: "authenticated", sub: PERFIS[0].sub, aud: "authenticated" });
    const cad = await esperar(() => useCadastrosBase(true));
    const func = await esperar(() => useFuncionarios(true));
    const maq = await esperar(() => useMaquinas(true));
    const prod = await esperar(() => useProdutos(true));
    const prev = await esperar(() => usePrevisoes(true));
    const cus = await esperar(() => useCustos(true));
    const rotasR = renderHook(() => useModelosRotasAlternativas(true));
    await new Promise((r) => setTimeout(r, 2500));
    const modelosRotas = rotasR.result.current;
    const { periodos, diasUteis, diasUteisSemana, operacoes } = cad as unknown as { periodos: never[]; diasUteis: string; diasUteisSemana: unknown; operacoes: string[] };
    const funcionarios = (func as unknown as { funcionarios: never[] }).funcionarios;
    const maquinas = (maq as unknown as { maquinas: never[] }).maquinas;
    const produtos = (prod as unknown as { produtos: Produto[] }).produtos;
    const previsoes = (prev as unknown as { previsoes: never[] }).previsoes;
    const fixedCosts = (cus as unknown as { fixedCosts: never[] }).fixedCosts;
    const periodosComDuracao = calcularPeriodosComDuracao(periodos);
    const periodosValidos = filtrarPeriodosValidos(periodosComDuracao);
    const horasPorDiaCalc = calcularHorasPorDia(periodosValidos);
    const duracaoMediaPeriodo = calcularDuracaoMediaPeriodo(periodosValidos, horasPorDiaCalc);
    const { custoHoraPorOperacao, custoHoraEmpresa } = calcularCustoHoraEOperacoes(funcionarios, fixedCosts, horasPorDiaCalc, diasUteis);
    const getLucroHora = (p: Produto) => calcularMargemProduto(p, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao).lucroHora;
    const linhas: unknown[] = [];
    // pares (a vale mais que b) revelados ao longo das semanas: pela ORDEM e, separadamente, pelas QUANTIDADES (comuns a todas as ordens compatíveis)
    const relOrdem = new Map<string, Set<string>>(); const relQtd = new Map<string, Set<string>>(); const todos = new Set<string>();
    const add = (m: Map<string, Set<string>>, a: string, b: string) => { if (!m.has(a)) m.set(a, new Set()); m.get(a)!.add(b); };
    for (const semana of (process.env.D6_SEMANAS || "").split(",").filter(Boolean)) {
      const rec = selecionarSemana(previsoes, semana);
      const ids = rec.itens.map((i) => i.produtoId);
      if (ehIndisponivel(indicadorOuIndisponivel(ids, modelosRotas, () => 1))) { linhas.push({ semana, indisponivel: true }); continue; }
      const dias = resolverDiasProdutivos(rec, toNumber(diasUteisSemana));
      const horasSemana = calcularHorasPorMaquinaSemana(horasPorDiaCalc, dias.length);
      const capIni = calcularCapacidadeInicialPorMaquina(maquinas, rec.maquinasIndisponiveis || [], horasSemana);
      const ag = calcularItensSemanaAgregados(rec.itens);
      const roda = (prio: (p: Produto) => number) => { const a = calcularAlocacaoSemanal(ag, rec.itens, produtos, capIni, periodosComDuracao, maquinas, operacoes, horasSemana, duracaoMediaPeriodo, prio); return JSON.stringify(a.resultados.map((r) => [r.produtoId, Math.round(r.quantidadeAlocada * 1e6), Math.round(r.deficit * 1e6)]).sort()); };
      const alvo = roda(getLucroHora);
      const verdadeira = [...ids].sort((a, b) => (getLucroHora(produtos.find((p) => p.id === b)!) - getLucroHora(produtos.find((p) => p.id === a)!)) || (a < b ? -1 : 1));
      verdadeira.forEach((x, i) => { todos.add(x); verdadeira.slice(i + 1).forEach((y) => add(relOrdem, x, y)); });
      const compat = perms(ids).filter((o) => roda(prioridadePorOrdem(o)) === alvo);
      // par revelado pelas quantidades = mesma relação em TODAS as ordens compatíveis
      let paresQtd = 0, certos = 0;
      for (const a of ids) for (const b of ids) if (a < b) {
        const antes = compat.every((o) => o.indexOf(a) < o.indexOf(b)), depois = compat.every((o) => o.indexOf(a) > o.indexOf(b));
        if (antes || depois) { paresQtd++; const [x, y] = antes ? [a, b] : [b, a]; add(relQtd, x, y); if (verdadeira.indexOf(x) < verdadeira.indexOf(y)) certos++; }
      }
      linhas.push({ semana, itens: ids.length, bitsOrdem: +lg2fat(ids.length).toFixed(1), ordensCompativeis: compat.length, bitsQtd: +(lg2fat(ids.length) - Math.log2(compat.length)).toFixed(1), pares: (ids.length * (ids.length - 1)) / 2, paresQtd, certos });
    }
    const fecho = (m: Map<string, Set<string>>) => { let n = 0; for (const a of todos) { const vis = new Set<string>(); const st = [...(m.get(a) || [])]; while (st.length) { const x = st.pop()!; if (vis.has(x)) continue; vis.add(x); st.push(...(m.get(x) || [])); } n += vis.size; } return n; };
    const n = todos.size;
    fs.writeFileSync(process.env.D6_SAIDA as string, JSON.stringify({ linhas, produtos: n, paresTotais: (n * (n - 1)) / 2, paresPelaOrdemComTransitividade: fecho(relOrdem), paresPelasQuantidadesComTransitividade: fecho(relQtd) }, null, 1));
  }, 900000);
});
