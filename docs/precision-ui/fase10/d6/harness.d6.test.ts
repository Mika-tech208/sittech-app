// D6 (Fase 10): harness de comparação main × experimental. SOMENTE LEITURA num banco LOCAL (cópia própria).
// Roda os MESMOS hooks de dados das telas (via PostgREST local) e as MESMAS funções puras que as telas
// Capacidade e Previsão chamam, e o motor da Escala pelo caminho da simulação de cobertura (montarEntrada + gerarEscala).
// Copiado para src/__d6__/ de cada worktree só para rodar; não faz parte do produto.
// Variáveis: D6_SEGREDO (arquivo com o segredo JWT local), D6_SAIDA (JSON de saída), D6_SEMANAS (lista "AAAA-MM-DD,...").
import { describe, it, expect, vi } from "vitest";
import fs from "node:fs";
import crypto from "node:crypto";
import { renderHook, waitFor } from "@testing-library/react";

vi.mock("@/services/supabase-client", async () => {
  const { createClient } = await import("@supabase/supabase-js");
  const fsm = await import("node:fs");
  const cr = await import("node:crypto");
  const seg = fsm.readFileSync(process.env.D6_SEGREDO as string, "utf8").trim();
  const b64u = (b: string) => Buffer.from(b).toString("base64url");
  const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64u(JSON.stringify({ role: "service_role", iss: "d6-local", iat: 0, exp: 4102444800 }));
  const jwt = `${h}.${p}.${cr.createHmac("sha256", seg).update(`${h}.${p}`).digest("base64url")}`;
  const supabase = createClient("http://127.0.0.1:54332", jwt, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(String(u).replace("/rest/v1", ""), i) },
  });
  return { supabase };
});

import { supabase } from "@/services/supabase-client";
import { useCadastrosBase } from "@/hooks/useCadastrosBase";
import { useFuncionarios } from "@/hooks/useFuncionarios";
import { useMaquinas } from "@/hooks/useMaquinas";
import { useProdutos } from "@/hooks/useProdutos";
import { usePrevisoes } from "@/hooks/usePrevisoes";
import { useCustos } from "@/hooks/useCustos";
import { useModelosRotasAlternativas } from "@/hooks/useModelosRotasAlternativas";
import { useApontadoRealSemana } from "@/hooks/useApontadoRealSemana";
import { calcularPeriodosComDuracao, filtrarPeriodosValidos, calcularHorasPorDia, calcularDuracaoMediaPeriodo, calcularHorasPorMaquinaSemana } from "@/lib/calculations/periodos";
import { calcularCustoHoraEOperacoes, calcularMargemProduto } from "@/features/custo-hora/calculations";
import { resolverDiasProdutivos } from "@/features/capacidade/diasEEquipe";
import { selecionarSemana } from "@/features/capacidade/selectors";
import {
  calcularItensSemanaAgregados, calcularCapacidadeInicialPorMaquina, calcularAlocacaoSemanal, prioridadeNeutra,
  calcularAnaliseCapacidadeSemanal, calcularCapacidadeMaximaSemana, calcularObservacoesSetup,
} from "@/features/capacidade/calculations";
import { calcularProdutosProgramados, calcularResumoProgramacaoPecas, comPossivelIndisponivel } from "@/features/previsao/progressoSemana";
import { algumProdutoComRotasAlternativas, ehIndisponivel, indicadorOuIndisponivel } from "@/features/produto-canonico/indicadores";
import { capacidadeProdutoUnico } from "@/features/produto-canonico/capacidadeRotas";
import { itensParaAnalise } from "@/features/produto-canonico/desdobrarPrevisao";
import { criarEscalaIO, resolverPrevisaoPorSemana } from "@/lib/escala/supabaseIO";
import { simularCobertura, simularSemana } from "@/lib/escala/simularCobertura";
import type { Produto } from "@/types/domain";

const toNumber = (v: unknown) => Number(v ?? 0) || 0;
const sha = (o: unknown) => crypto.createHash("sha256").update(JSON.stringify(o)).digest("hex").slice(0, 16);
// forma canônica (independe da ORDEM): chaves ordenadas e listas ordenadas pelo próprio conteúdo
const canon = (o: unknown): unknown => {
  if (o instanceof Map) return canon(Object.fromEntries(o));
  if (o instanceof Set) return canon([...o]);
  if (Array.isArray(o)) return o.map(canon).map((x) => [JSON.stringify(x), x] as const).sort((a, b) => (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0)).map((x) => x[1]);
  if (o && typeof o === "object") return Object.fromEntries(Object.keys(o).sort().map((k) => [k, canon((o as Record<string, unknown>)[k])]));
  return o;
};
const shaC = (o: unknown) => sha(canon(o));
const semProduto = <T extends Record<string, unknown>>(r: T) => { const { produto, ...resto } = r as T & { produto?: unknown }; void produto; return resto; };

async function esperar<T extends { loading?: boolean }>(fn: () => T) {
  const r = renderHook(fn);
  await waitFor(() => expect(r.result.current.loading).toBe(false), { timeout: 60000 });
  return r.result.current;
}

describe("D6 harness", () => {
  it("roda Capacidade, Previsão e Escala nas semanas reais", async () => {
    const cad = await esperar(() => useCadastrosBase(true));
    const func = await esperar(() => useFuncionarios(true));
    const maq = await esperar(() => useMaquinas(true));
    const prod = await esperar(() => useProdutos(true));
    const prev = await esperar(() => usePrevisoes(true));
    const cus = await esperar(() => useCustos(true));
    const rotasR = renderHook(() => useModelosRotasAlternativas(true));
    await new Promise((r) => setTimeout(r, 3000));
    const modelosRotas = rotasR.result.current;

    const { periodos, diasUteis, diasUteisSemana, operacoes } = cad as unknown as { periodos: never[]; diasUteis: unknown; diasUteisSemana: unknown; operacoes: string[] };
    const funcionarios = (func as unknown as { funcionarios: never[] }).funcionarios;
    const maquinas = (maq as unknown as { maquinas: never[] }).maquinas;
    const produtos = (prod as unknown as { produtos: Produto[] }).produtos;
    const previsoes = (prev as unknown as { previsoes: never[] }).previsoes;
    const fixedCosts = (cus as unknown as { fixedCosts: never[] }).fixedCosts;

    const periodosComDuracao = calcularPeriodosComDuracao(periodos);
    const periodosValidos = filtrarPeriodosValidos(periodosComDuracao);
    const horasPorDiaCalc = calcularHorasPorDia(periodosValidos);
    const duracaoMediaPeriodo = calcularDuracaoMediaPeriodo(periodosValidos, horasPorDiaCalc);
    const { custoHoraPorOperacao, custoHoraEmpresa } = calcularCustoHoraEOperacoes(funcionarios, fixedCosts, horasPorDiaCalc, diasUteis as never);
    const margem = (p: Produto) => calcularMargemProduto(p, custoHoraPorOperacao, custoHoraEmpresa, periodosComDuracao);
    const getLucroHora = (p: Produto) => margem(p).lucroHora;

    const semanas = (process.env.D6_SEMANAS || "").split(",").filter(Boolean);
    const saida: Record<string, unknown> = { modelosRotas: modelosRotas.map((m) => m.produtoCanonicoId) };
    for (const semana of semanas) {
      const rec = selecionarSemana(previsoes, semana);
      const dias = resolverDiasProdutivos(rec, toNumber(diasUteisSemana));
      const horasSemana = calcularHorasPorMaquinaSemana(horasPorDiaCalc, dias.length);
      const FATORES = (process.env.D6_FATORES || "1").split(",").map(Number);
      const capIni = calcularCapacidadeInicialPorMaquina(maquinas, rec.maquinasIndisponiveis || [], horasSemana);
      const ids = rec.itens.map((i) => i.produtoId);
      const rotasAlt = algumProdutoComRotasAlternativas(ids, modelosRotas);
      const capacidade: Record<string, unknown> = {};
      for (const fator of FATORES) for (const [perfil0, prio] of [["comPreco", getLucroHora], ["semPreco", prioridadeNeutra]] as const) {
        const perfil = fator === 1 ? perfil0 : `${perfil0}_x${fator}`;
        const itensF = rec.itens.map((it) => ({ ...it, quantidade: it.quantidade * fator }));
        const agregados = calcularItensSemanaAgregados(itensF);
        const aloc = indicadorOuIndisponivel(ids, modelosRotas, () => calcularAlocacaoSemanal(agregados, itensF, produtos, capIni, periodosComDuracao, maquinas, operacoes, horasSemana, duracaoMediaPeriodo, prio));
        if (ehIndisponivel(aloc)) { capacidade[perfil] = { indisponivel: true }; continue; }
        const resultados = aloc.resultados.map(semProduto);
        const porProduto = Object.fromEntries(aloc.resultados.map((r) => [r.produtoId, { alocada: r.quantidadeAlocada, deficit: r.deficit, gargalo: r.gargalo }]));
        const lucro = aloc.resultados.reduce((s, r) => s + (r.produto ? r.quantidadeAlocada * margem(r.produto).margemRS : 0), 0);
        const deficitPecas = aloc.resultados.reduce((s, r) => s + Math.max(0, r.deficit), 0);
        const uso = aloc.usoPorOperacao.map((u) => ({ op: u.operacao, usado: u.usado, total: u.total, pct: u.total > 0 ? (100 * u.usado) / u.total : null }));
        const resultadosNum = Object.fromEntries(aloc.resultados.map((r) => [r.produtoId, { alocada: r.quantidadeAlocada, deficit: r.deficit, gargalo: r.gargalo }]).sort());
        capacidade[perfil] = { resultadosNum, canon: shaC({ resultados, uso: aloc.usoPorOperacao }), ordem: aloc.resultados.map((r) => r.produtoId), porProduto, deficitPecas, lucroEstimado: lucro, uso, hashBruto: sha({ resultados, uso: aloc.usoPorOperacao, resumo: { a: aloc.resumo.atendidos.length, d: aloc.resumo.comDeficit.length, s: aloc.resumo.operacoesComSobra.map((o) => o.operacao) } }) };
      }
      const analise = indicadorOuIndisponivel(ids, modelosRotas, () => calcularAnaliseCapacidadeSemanal(rec.itens, produtos, maquinas, periodosComDuracao, horasSemana));
      const capMax = indicadorOuIndisponivel(ids, modelosRotas, () => calcularCapacidadeMaximaSemana(rec.itens, produtos, maquinas, periodosComDuracao, horasSemana));
      const resultadosCap = ehIndisponivel(capMax) ? [] : capMax.resultadosPorItem;
      const apont = renderHook(() => useApontadoRealSemana(true, semana));
      await waitFor(() => expect((apont.result.current as { mapa: unknown }).mapa !== undefined && !(apont.result.current as { loading?: boolean }).loading).toBe(true), { timeout: 60000 });
      await new Promise((r) => setTimeout(r, 500));
      const mapa = (apont.result.current as { mapa: Map<string, never> | null }).mapa;
      const programados = comPossivelIndisponivel(calcularProdutosProgramados(rec.itens, resultadosCap, mapa), rotasAlt ? new Set(ids) : new Set<string>());
      const observ = ehIndisponivel(analise) ? [] : calcularObservacoesSetup(analise, produtos, getLucroHora);
      const previsao = {
        rotasAlternativas: rotasAlt,
        itens: rec.itens.length,
        produtosDistintos: new Set(ids).size,
        hashAnalise: sha(analise), hashCapMax: sha(capMax), canonAnalise: shaC(analise), canonCapMax: shaC(capMax),
        maquinaLimitante: ehIndisponivel(capMax) ? null : (capMax as { maquinaLimitante?: { id: string } | null }).maquinaLimitante?.id ?? null,
        maquinaMaisCarregada: ehIndisponivel(analise) ? null : (analise as { maquinaMaisCarregada?: { maquinaId: string } | null }).maquinaMaisCarregada?.maquinaId ?? null,
        numerosCapMax: ehIndisponivel(capMax) ? null : { estimada: capMax.capacidadeEstimadaReais, maximo: capMax.maximoTotalReais, limitante: capMax.maquinaLimitante, porItem: Object.fromEntries(capMax.resultadosPorItem.map((r) => [rec.itens.find((i) => i.id === r.itemId)?.produtoId ?? r.itemId, { max: r.maximoPossivel, etapa: r.etapaLimitante }]).sort()) },
        numerosAnalise: ehIndisponivel(analise) ? null : Object.fromEntries((analise as { maquinas: { maquinaId: string; pct: number; horasNecessarias?: number }[] }).maquinas.map((m) => [m.maquinaId, m.pct]).sort()),
        hashProgramados: sha(programados), canonProgramados: shaC(programados), hashResumo: sha(calcularResumoProgramacaoPecas(programados)), hashObservacoes: sha(observ), canonObservacoes: shaC(observ),
      };

      const rotas = rec.itens.filter((it) => modelosRotas.some((m) => m.produtoCanonicoId === it.produtoId)).map((it) => {
        const modelo = modelosRotas.find((m) => m.produtoCanonicoId === it.produtoId)!;
        const produto = produtos.find((p) => p.id === it.produtoId);
        if (!produto) return { item: it.id, semProduto: true };
        const cap = capacidadeProdutoUnico(produto, it.maquinasPorEtapa, modelo, periodosComDuracao, horasSemana);
        const ipa = itensParaAnalise([it], produtos, modelosRotas, periodosComDuracao, horasSemana);
        return { produto: it.produtoId, maxPecas: cap.maxPecas, gargalo: cap.gargalo, porRota: cap.porRota.map((r) => ({ rota: r.rota.id, max: r.maxPecas, gargalo: r.gargalo })), divisao: Object.values(ipa.divisao)[0] ?? null, hash: sha({ cap, d: ipa.divisao, i: ipa.itens }), canon: shaC({ cap, d: ipa.divisao, i: ipa.itens }) };
      });
      let escala: unknown = null;
      const previsaoId = await resolverPrevisaoPorSemana(supabase as never, semana);
      if (previsaoId) {
        const agoraMs = Date.parse(`${semana}T00:00:00-03:00`);
        const estado = await criarEscalaIO(supabase as never, previsaoId).carregarEstado(agoraMs);
        if (estado.produtoUnico) escala = { produtoUnico: true, hashEstadoItens: sha(estado.itens), canonEstadoItens: shaC(estado.itens) };
        else {
          const { montada, resultado } = simularSemana(estado, agoraMs);
          const cob = simularCobertura(estado, agoraMs, { sugerir: false });
          escala = {
            alocacoes: resultado.alocacoes.length,
            hashEntrada: sha(montada.entrada), canonEntrada: shaC(montada.entrada), hashAvisos: sha(montada.avisos), canonAvisos: shaC(montada.avisos), hashResultado: sha(resultado), canonResultado: shaC(resultado),
            hashCobertura: sha(cob), canonCobertura: shaC(cob), coberturaPct: (cob.atual as { percentual?: number }).percentual ?? null,
            pecasPorPool: Object.fromEntries(Object.entries(resultado.pecasPorPool ?? {}).sort()),
          };
        }
      }
      saida[semana] = { capacidade, previsao, rotas, escala };
    }
    fs.writeFileSync(process.env.D6_SAIDA as string, JSON.stringify(saida, null, 1));
  }, 600000);
});
