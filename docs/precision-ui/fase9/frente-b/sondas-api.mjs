// Fase 9 / Frente B — sondas DIRETAS à API (REST/RPC pelo gateway local) com o token de CADA perfil, fora do app.
// Só ambiente LOCAL (gateway 127.0.0.1:54323 -> PostgREST 54333 -> banco sittech_f9_sec_*). Nunca DEV/PROD.
// Saída SEM valores: por via, status HTTP + nº de linhas + nº de valores monetários não nulos (ou código de erro).
// Gravações usam "Prefer: tx=rollback" (o PostgREST desfaz a transação): nada fica gravado.
// Uso: node sondas-api.mjs <arquivo .env com E2E_JWT_SECRET> <rótulo da fase> > saida.tsv
import crypto from "node:crypto";
import fs from "node:fs";

const [arqEnv, fase = "?"] = process.argv.slice(2);
const env = Object.fromEntries(fs.readFileSync(arqEnv, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const GW = process.env.GW || "http://127.0.0.1:54323";
if (!/^http:\/\/127\.0\.0\.1:/.test(GW)) throw new Error("TRAVA: gateway não local");
const b64u = (b) => Buffer.from(b).toString("base64url");
const jwt = (c) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const p = b64u(JSON.stringify(c)); return `${h}.${p}.${crypto.createHmac("sha256", env.E2E_JWT_SECRET).update(`${h}.${p}`).digest("base64url")}`; };
const SERVICE = jwt({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 });
const ANON = jwt({ role: "anon", iss: "e2e-local", iat: 0, exp: 4102444800 });

async function req(token, method, path, body, extra = {}) {
  const r = await fetch(GW + "/rest/v1" + path, { method, headers: { authorization: `Bearer ${token}`, apikey: ANON, "content-type": "application/json", accept: "application/json", ...extra }, body: body ? JSON.stringify(body) : undefined });
  const t = await r.text(); let j = null; try { j = t ? JSON.parse(t) : null; } catch { j = null; }
  return { status: r.status, j };
}
const DINHEIRO = /^(valor|valor_unitario|salario_base|custo_.*|produto_valor_unitario|valor_atribuido_operacao|custo_fixo_total|custo_funcionarios_total|faturamento_bruto|.*_valor)$/;
function resumo({ status, j }, chaves) {
  if (status >= 400) return `${status}:${j?.code || "?"}`;
  if (Array.isArray(j)) {
    let nn = 0; for (const l of j) for (const [k, v] of Object.entries(l || {})) if ((chaves ? chaves.includes(k) : DINHEIRO.test(k)) && v !== null && v !== undefined) nn++;
    return `${status}:L${j.length}:V${nn}`;
  }
  if (typeof j === "number") return `${status}:num`;
  return `${status}:${j === null ? "null" : typeof j}`;
}

const PERFIS = [
  "admin1", "semperm", "usuario1", "usuario2", "operador-integ", "capacidade-integ", "previsao-integ", "produtos-integ", "financeiro-integ",
  "f9-so-custo-hora", "f9-so-financeiro", "f9-so-funcionarios", "f9-so-escala", "f9-so-apontamento", "f9-hist-sem-fin", "f9-hist-fin", "f9-hist-ch",
  "f9-prod-ch", "f9-prev-ch", "f9-prod-fin", "f9-fin-ch", "f9-capac-prev",
];
const us = (await req(SERVICE, "GET", `/usuarios?select=auth_user_id,email&email=in.(${PERFIS.map((p) => `"${p}@e2e.invalid"`).join(",")})`)).j;
const idDe = Object.fromEntries(us.map((u) => [u.email.split("@")[0], u.auth_user_id]));
const ADM = jwt({ sub: idDe["admin1"], role: "authenticated", aud: "authenticated", iat: 0, exp: 4102444800 }); // só para descobrir ids (service_role não tem grant em todas as tabelas)
const op = (await req(ADM, "GET", "/operacoes?select=id&order=id&limit=1")).j[0].id;
const cat = (await req(ADM, "GET", "/categorias?select=id&order=id&limit=1")).j[0].id;
const fun = (await req(ADM, "GET", "/funcionarios?select=id&order=id&limit=1")).j[0].id;
const fat = (await req(ADM, "GET", "/faturamentos?select=id&order=id&limit=1")).j?.[0]?.id ?? null;
const prev = (await req(ADM, "GET", "/previsoes?select=id,semana_inicio&order=semana_inicio.desc&limit=1")).j[0];
const indisp = (await req(ADM, "GET", `/previsao_maquinas_indisponiveis?select=maquina_id&previsao_id=eq.${prev.id}`)).j.map((x) => x.maquina_id);
const maq = (await req(ADM, "GET", "/maquinas?select=id&ativo=eq.true&order=id&limit=1")).j[0].id;
const P = { p_data_inicial: "2000-01-01", p_data_final: "2100-01-01" };
const RB = { prefer: "tx=rollback,return=minimal" };

const VIAS = [
  ["P1 produtos.valor_unitario (coluna)", (t) => req(t, "GET", "/produtos?select=valor_unitario")],
  ["P2 view produtos_preco_venda", (t) => req(t, "GET", "/produtos_preco_venda?select=valor_unitario")],
  ["C1 custos congelados (3 colunas)", (t) => req(t, "GET", "/apontamentos_producao?select=custo_hora_operacao_vigente,custo_operacional_periodo_vigente,custo_unitario_referencia_periodo_vigente")],
  ["C1b apontamentos select=* (limit 50)", (t) => req(t, "GET", "/apontamentos_producao?select=*&limit=50")],
  ["C1c colunas de trabalho do apontamento", (t) => req(t, "GET", "/apontamentos_producao?select=id,data,periodo_id,quantidade_produzida,meta_periodo_vigente,funcionario_id"), "linhas"],
  ["C2 rpc calcular_custo_hora_operacao_vigente", (t) => req(t, "POST", "/rpc/calcular_custo_hora_operacao_vigente", { p_operacao_id: op })],
  ["C3 rpc obter_indicadores_producao (custos)", (t) => req(t, "POST", "/rpc/obter_indicadores_producao", P), ["custo_hora_operacao_vigente", "custo_operacional_periodo_vigente", "custo_unitario_referencia_periodo_vigente"]],
  ["C3b rpc obter_indicadores_producao (preço)", (t) => req(t, "POST", "/rpc/obter_indicadores_producao", P), ["produto_valor_unitario"]],
  ["C4 rpc obter_paradas_producao (custo/h)", (t) => req(t, "POST", "/rpc/obter_paradas_producao", P), ["custo_hora_operacao_vigente"]],
  ["C4b rpc obter_paradas_producao (valor atrib.)", (t) => req(t, "POST", "/rpc/obter_paradas_producao", P), ["valor_atribuido_operacao"]],
  ["C5 rpc obter_paradas_producao__nucleo (R2)", (t) => req(t, "POST", "/rpc/obter_paradas_producao__nucleo", P)],
  ["C6 rpc obter_indicadores_producao__nucleo", (t) => req(t, "POST", "/rpc/obter_indicadores_producao__nucleo", P)],
  ["F1 fixed_costs.valor", (t) => req(t, "GET", "/fixed_costs?select=valor")],
  ["F1b variable_entries.valor", (t) => req(t, "GET", "/variable_entries?select=valor")],
  ["F2 funcionarios.salario_base", (t) => req(t, "GET", "/funcionarios?select=salario_base")],
  ["F3 faturamentos (custos e totais)", (t) => req(t, "GET", "/faturamentos?select=*")],
  ["F4 receitas.valor", (t) => req(t, "GET", "/receitas?select=valor")],
  ["F5 funcionario_custos.valor", (t) => req(t, "GET", "/funcionario_custos?select=valor")],
  ["W1 INSERT fixed_costs (rollback)", (t) => req(t, "POST", "/fixed_costs", { descricao: "sonda f9", categoria_id: cat, valor: 1 }, RB)],
  ["W2 INSERT variable_entries (rollback)", (t) => req(t, "POST", "/variable_entries", { mes: "2026-12-01", descricao: "sonda f9", categoria_id: cat, valor: 1 }, RB)],
  ["W3 INSERT funcionarios (rollback)", (t) => req(t, "POST", "/funcionarios", { nome: "Sonda F9", operacao_id: op, salario_base: 1 }, RB)],
  ["W4 INSERT funcionario_custos (rollback)", (t) => req(t, "POST", "/funcionario_custos", { funcionario_id: fun, descricao: "sonda f9", valor: 1 }, RB)],
  ["W5 INSERT faturamentos (rollback)", (t) => req(t, "POST", "/faturamentos", { mes: "2099-01-01" }, RB)],
  ["W6 INSERT receitas (rollback)", (t) => req(t, "POST", "/receitas", { faturamento_id: fat, data: "2099-01-02", descricao: "sonda f9", valor: 1 }, RB)],
  ["W7 PATCH fixed_costs todos (rollback)", (t) => req(t, "PATCH", "/fixed_costs?id=not.is.null", { descricao: "sonda f9" }, { prefer: "tx=rollback,return=representation" }), "linhas"],
  ["K1 rpc upsert_previsao_semana (só indisponíveis, rollback)", (t) => req(t, "POST", "/rpc/upsert_previsao_semana", { p_semana_inicio: prev.semana_inicio, p_itens_previsto: null, p_itens_realizado: null, p_maquinas_indisponiveis: [...new Set([...indisp, maq])], p_dias_produtivos: null, p_equipe_semana: null }, { prefer: "tx=rollback" })],
  ["X1 rpc escala_wip_modo", (t) => req(t, "POST", "/rpc/escala_wip_modo", {})],
];

const linhas = [["fase", "perfil", "via", "resultado"].join("\t")];
const tokens = [["service_role", SERVICE], ["anon", ANON], ...PERFIS.map((p) => [p, idDe[p] ? jwt({ sub: idDe[p], role: "authenticated", aud: "authenticated", email: `${p}@e2e.invalid`, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 }) : null])];
for (const [perfil, tok] of tokens) {
  if (!tok) { linhas.push([fase, perfil, "-", "SEM_USUARIO"].join("\t")); continue; }
  for (const [nome, f, chaves] of VIAS) {
    let r; try { r = await f(tok); } catch (e) { r = { status: 599, j: { code: String(e.message).slice(0, 20) } }; }
    const res = chaves === "linhas" ? (r.status >= 400 ? `${r.status}:${r.j?.code}` : `${r.status}:L${Array.isArray(r.j) ? r.j.length : "-"}`) : resumo(r, Array.isArray(chaves) ? chaves : null);
    linhas.push([fase, perfil, nome, res].join("\t"));
  }
}
process.stdout.write(linhas.join("\n") + "\n");
