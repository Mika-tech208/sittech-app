// D6 — perfis (Fase 10). SOMENTE LEITURA num banco LOCAL (cópia própria com etapas 1–3 + V15-1 + V15-4 + perfis sintéticos).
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

describe("D6 perfis", () => {
  it("Capacidade e Previsão por perfil", async () => {
    const semanas = (process.env.D6_SEMANAS || "").split(",").filter(Boolean);
    const FATORES = (process.env.D6_FATORES || "1").split(",").map(Number);
    // dados do SERVIDOR (service_role), iguais para todos: base da variante "servidor"
    const admin = createClient("http://127.0.0.1:54332", SERVICE, { auth: { persistSession: false }, global: { fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(String(u).replace("/rest/v1", ""), i) } });
    const dadosServidor = await carregarDadosPrioridade(admin as never);
    const saida: Record<string, unknown> = {};
    for (const perfil of PERFIS) {
      (globalThis as { __d6jwt?: string }).__d6jwt = assinar({ role: "authenticated", sub: perfil.sub, aud: "authenticated" });
      const usuario = { papel: perfil.papel, permissoes: perfil.permissoes };
      const acessoCapacidade = temPermissao(usuario as never, "capacidade");
      const acessoPrevisao = temPermissao(usuario as never, "previsao");
      const verPreco = podeVerPrecoVenda(usuario as never);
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
      const prioTela = verPreco ? getLucroHora : prioridadeNeutra;
      const dados = {
        funcionarios: funcionarios.length, fixedCosts: fixedCosts.length, produtos: produtos.length, produtosComPreco: produtos.filter((p) => !p.precoOculto && p.valorUnitario > 0).length,
        previsoes: previsoes.length, maquinas: maquinas.length, periodos: periodos.length, diasUteisSemana: toNumber(diasUteisSemana),
        hashCustoHora: sha({ custoHoraPorOperacao, custoHoraEmpresa }),
        // ordem por lucro/hora QUE ESTE PERFIL CALCULARIA (só ids): igual à do admin?
        ordemLucroHora: sha(produtos.map((p) => [p.id, getLucroHora(p)] as const).sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : 1)).map((x) => x[0])),
      };
      const porSemana: Record<string, unknown> = {};
      for (const semana of semanas) {
        const rec = selecionarSemana(previsoes, semana);
        const dias = resolverDiasProdutivos(rec, toNumber(diasUteisSemana));
        const horasSemana = calcularHorasPorMaquinaSemana(horasPorDiaCalc, dias.length);
        const capIni = calcularCapacidadeInicialPorMaquina(maquinas, rec.maquinasIndisponiveis || [], horasSemana);
        const ids = rec.itens.map((i) => i.produtoId);
        const ordemSrv = ordemPrioridade(dadosServidor, ids);
        const cap: Record<string, unknown> = {};
        for (const fator of FATORES) for (const [variante, prio] of [["tela", prioTela], ["servidor", verPreco ? getLucroHora : prioridadePorOrdem(ordemSrv)], ["servidorTodos", prioridadePorOrdem(ordemSrv)]] as const) {
          const itensF = rec.itens.map((it) => ({ ...it, quantidade: it.quantidade * fator }));
          const aloc = indicadorOuIndisponivel(ids, modelosRotas, () => calcularAlocacaoSemanal(calcularItensSemanaAgregados(itensF), itensF, produtos, capIni, periodosComDuracao, maquinas, operacoes, horasSemana, duracaoMediaPeriodo, prio));
          const k = `${variante}_x${fator}`;
          if (ehIndisponivel(aloc)) { cap[k] = { indisponivel: true }; continue; }
          const porProduto = Object.fromEntries(aloc.resultados.map((r) => [r.produtoId, [Math.round(r.quantidadeAlocada * 1e6) / 1e6, Math.round(r.deficit * 1e6) / 1e6, r.gargalo ?? null]]).sort());
          cap[k] = {
            porProduto, ordem: aloc.resultados.map((r) => r.produtoId),
            deficit: Math.round(aloc.resultados.reduce((s, r) => s + Math.max(0, r.deficit), 0) * 1e6) / 1e6,
            uso: Object.fromEntries(aloc.usoPorOperacao.map((u) => [u.operacao, Math.round(u.usado * 1e6) / 1e6]).sort()),
            atendidos: aloc.resumo.atendidos.length, comDeficit: aloc.resumo.comDeficit.length,
          };
        }
        const analise = indicadorOuIndisponivel(ids, modelosRotas, () => calcularAnaliseCapacidadeSemanal(rec.itens, produtos, maquinas, periodosComDuracao, horasSemana));
        const capMax = indicadorOuIndisponivel(ids, modelosRotas, () => calcularCapacidadeMaximaSemana(rec.itens, produtos, maquinas, periodosComDuracao, horasSemana));
        const observ = ehIndisponivel(analise) ? [] : calcularObservacoesSetup(analise, produtos, getLucroHora);
        const rotas = rec.itens.filter((it) => modelosRotas.some((m) => m.produtoCanonicoId === it.produtoId)).map((it) => {
          const p = produtos.find((x) => x.id === it.produtoId); const m = modelosRotas.find((x) => x.produtoCanonicoId === it.produtoId)!;
          if (!p) return { semProduto: it.produtoId };
          const c = capacidadeProdutoUnico(p, it.maquinasPorEtapa, m, periodosComDuracao, horasSemana);
          return { produto: it.produtoId, max: c.maxPecas, porRota: c.porRota.map((r) => [r.rota.id, r.maxPecas]) };
        });
        porSemana[semana] = {
          itens: rec.itens.length, cap,
          previsao: {
            analise: ehIndisponivel(analise) ? "indisponivel" : sha((analise as { maquinas: { maquinaId: string; pct: number }[] }).maquinas.map((x) => [x.maquinaId, Math.round(x.pct * 1e6)]).sort()),
            capMax: ehIndisponivel(capMax) ? "indisponivel" : sha(capMax.resultadosPorItem.map((r) => [rec.itens.find((i) => i.id === r.itemId)?.produtoId, r.maximoPossivel]).sort()),
            observacoes: sha(observ.map((o) => JSON.stringify(o).replace(/[\d.,]+/g, "#"))),
          },
          rotas: sha(rotas),
        };
      }
      saida[perfil.nome] = { acessoCapacidade, acessoPrevisao, verPreco, dados, semanas: porSemana };
    }
    fs.writeFileSync(process.env.D6_SAIDA as string, JSON.stringify(saida, null, 1));
  }, 900000);
});
