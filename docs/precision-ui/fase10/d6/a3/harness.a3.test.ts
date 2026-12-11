// A3 (Fase 10): homologação da Capacidade protegida. SOMENTE LEITURA num banco LOCAL (cópia com etapas 1–3 + V15-1 + V15-4 + perfis sintéticos).
// Reproduz o que a TELA faz em cada perfil:
//  - administrador: hooks da tela com o JWT dele + calcularAlocacaoDaSemana (cálculo local);
//  - demais perfis com `capacidade`: o caminho da rota protegida (carregarEntradaPlano com service_role ->
//    calcularAlocacaoDaSemana -> montarRespostaProtegida) e a remontagem da tela com os produtos DAQUELE perfil.
// Cargas ×2/×3/×5: as quantidades previstas são multiplicadas na entrada (nos dois caminhos), sem gravar nada.
// Saída só com quantidades, nomes de operação e hashes. Nenhum valor em R$.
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
import { temPermissao } from "@/lib/permissoes";
import { podeVerPrecoVenda } from "@/lib/precoVenda";
import { calcularAlocacaoDaSemana, type EntradaPlanoAlocacao } from "@/features/capacidade/planoAlocacao";
import { montarRespostaProtegida, remontarAlocacao } from "@/features/capacidade/alocacaoProtegida";
import { carregarEntradaPlano } from "@/lib/capacidade/alocacaoServidor";
import { ehIndisponivel } from "@/features/produto-canonico/indicadores";
import type { AlocacaoSemanal } from "@/features/capacidade/types";
import type { Previsao, Produto } from "@/types/domain";

const seg = fs.readFileSync(process.env.D6_SEGREDO as string, "utf8").trim();
const b64u = (b: string) => Buffer.from(b).toString("base64url");
const assinar = (p: object) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const c = b64u(JSON.stringify({ iss: "d6-local", iat: 0, exp: 4102444800, ...p })); return `${h}.${c}.${crypto.createHmac("sha256", seg).update(`${h}.${c}`).digest("base64url")}`; };
const sha = (o: unknown) => crypto.createHash("sha256").update(JSON.stringify(o)).digest("hex").slice(0, 16);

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
const escalar = (previsoes: Previsao[], fator: number): Previsao[] => previsoes.map((p) => ({ ...p, itens: p.itens.map((i) => ({ ...i, quantidade: i.quantidade * fator })) }));
// resultado OPERACIONAL comparado entre perfis (a ordem de exibição fica de fora; vai à parte)
const operacional = (a: AlocacaoSemanal | { indisponivel: true }) => ehIndisponivel(a) ? "INDISPONIVEL" : {
  porProduto: Object.fromEntries(a.resultados.map((r) => [r.produtoId, [r.quantidade, r.quantidadeAlocada, r.deficit, r.gargalo, r.semFluxo, r.semProduto]]).sort()),
  uso: a.usoPorOperacao.map((u) => [u.operacao, u.total, u.restante, u.usado, u.numMaquinas, u.maquinasIntegrais, u.horasParcial, u.restanteDiasPeriodos]).sort(),
  atendidos: a.resumo.atendidos.map((r) => r.produtoId).sort(), comDeficit: a.resumo.comDeficit.map((r) => r.produtoId).sort(), sobra: a.resumo.operacoesComSobra.map((u) => u.operacao).sort(),
};

describe("A3 homologação por perfil", () => {
  it("mesmo resultado operacional para todos os perfis autorizados", async () => {
    const semanas = (process.env.D6_SEMANAS || "").split(",").filter(Boolean);
    const FATORES = (process.env.D6_FATORES || "1").split(",").map(Number);
    const SERVICE = assinar({ role: "service_role" });
    const servico = createClient("http://127.0.0.1:54332", SERVICE, { auth: { persistSession: false }, global: { fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(String(u).replace("/rest/v1", ""), i) } });
    const saida: Record<string, unknown> = {};
    for (const perfil of PERFIS) {
      (globalThis as { __d6jwt?: string }).__d6jwt = assinar({ role: "authenticated", sub: perfil.sub, aud: "authenticated" });
      const usuario = { papel: perfil.papel, permissoes: perfil.permissoes };
      const acesso = temPermissao(usuario as never, "capacidade");
      if (!acesso) { saida[perfil.nome] = { acessoCapacidade: false }; continue; }
      // caminho da rota: service_role para os dados + cliente DO USUÁRIO para a RPC de máquinas indisponíveis agora
      const clienteUsuario = createClient("http://127.0.0.1:54332", "x", { auth: { persistSession: false }, global: { headers: { Authorization: `Bearer ${(globalThis as { __d6jwt?: string }).__d6jwt}` }, fetch: (u: RequestInfo | URL, i?: RequestInit) => fetch(String(u).replace("/rest/v1", ""), i) } });
      const entradaServidor = await carregarEntradaPlano(servico as never, clienteUsuario as never);
      const calculoLocal = perfil.papel === "admin"; // regra da tela
      const cad = await esperar(() => useCadastrosBase(true));
      const func = await esperar(() => useFuncionarios(true));
      const maq = await esperar(() => useMaquinas(true));
      const prod = await esperar(() => useProdutos(true));
      const prevR = renderHook(() => usePrevisoes(true)); // relido depois: a indisponibilidade "agora" chega em seguida
      await waitFor(() => expect(prevR.result.current.loading).toBe(false), { timeout: 60000 });
      const cus = await esperar(() => useCustos(true));
      const rotasR = renderHook(() => useModelosRotasAlternativas(true));
      await new Promise((r) => setTimeout(r, 2500));
      const c = cad as unknown as { periodos: never[]; diasUteis: string; diasUteisSemana: string; operacoes: string[] };
      const produtosPerfil = (prod as unknown as { produtos: Produto[] }).produtos;
      const local: EntradaPlanoAlocacao = {
        operacoes: c.operacoes, periodos: c.periodos, diasUteis: c.diasUteis, diasUteisSemana: c.diasUteisSemana,
        maquinas: (maq as unknown as { maquinas: never[] }).maquinas, funcionarios: (func as unknown as { funcionarios: never[] }).funcionarios,
        fixedCosts: (cus as unknown as { fixedCosts: never[] }).fixedCosts, produtos: produtosPerfil,
        previsoes: prevR.result.current.previsoes, modelosRotas: rotasR.result.current,
      };
      const porSemana: Record<string, unknown> = {};
      for (const semana of semanas) for (const fator of FATORES) {
        let aloc: AlocacaoSemanal | { indisponivel: true };
        let rede: unknown = null;
        if (calculoLocal) aloc = calcularAlocacaoDaSemana({ ...local, previsoes: escalar(local.previsoes, fator) }, semana);
        else {
          const e = { ...entradaServidor, previsoes: escalar(entradaServidor.previsoes, fator) };
          const resp = JSON.parse(JSON.stringify(montarRespostaProtegida(calcularAlocacaoDaSemana(e, semana), e.produtos))); // o que trafega na rede
          rede = resp;
          aloc = resp.indisponivel ? { indisponivel: true } : remontarAlocacao(resp, produtosPerfil);
        }
        const op = operacional(aloc);
        porSemana[`${semana}_x${fator}`] = {
          op, hashOp: sha(op), ordemExibida: ehIndisponivel(aloc) ? null : (aloc as AlocacaoSemanal).resultados.map((r) => r.produtoId),
          redeChaves: rede ? [...new Set(JSON.stringify(rede).match(/"[A-Za-z_]+":/g) || [])].sort() : null,
          redeHash: rede ? sha(rede) : null,
        };
      }
      saida[perfil.nome] = { acessoCapacidade: true, calculoLocal, verPreco: podeVerPrecoVenda(usuario as never), semanas: porSemana };
    }
    fs.writeFileSync(process.env.D6_SAIDA as string, JSON.stringify(saida, null, 1));
  }, 900000);
});
