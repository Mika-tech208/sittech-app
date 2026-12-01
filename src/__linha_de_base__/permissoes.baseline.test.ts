// LINHA DE BASE de permissões do Sittech Gestão (Precision UI — Fase 0).
//
// Objetivo: CONGELAR o comportamento atual de autorização. Qualquer mudança
// futura em permissões (chave nova/removida, quem acessa o quê, rota de API
// que deixa de checar, política RLS alterada) deve QUEBRAR este teste — aí a
// mudança precisa ser revisada de propósito e o snapshot atualizado
// conscientemente (`npx vitest run -u <arquivo>`), nunca por acidente.
//
// Documento correspondente: docs/precision-ui/permissoes.md
//
// Só lê código: não acessa banco, rede nem .env. Leitura de arquivos via
// path.join(process.cwd(), ...) (compatível com Windows).

import fs from "fs";
import path from "path";
import { describe, expect, it } from "vitest";
import {
  GRUPOS_PERMISSOES,
  PERMISSOES_VALIDAS,
  PRESET_SUPERVISAO_PRODUCAO,
  temAlgumaPermissaoProducaoReal,
  temPermissao,
  type Permissao,
} from "@/lib/permissoes";
import { podeFechar, podeFecharSemContagem } from "@/lib/escala/fechamento/http";
import { podeLerPostos } from "@/lib/escala/fechamento/httpPostos";
import { podeApontarNoFechamento } from "@/lib/escala/fechamento/httpApontamentos";
import { autorizadoWip } from "@/lib/escala/wipServico";
import { INTELLIGENCE_TOOLS } from "@/features/intelligence/tools";

const RAIZ = process.cwd();
const ler = (rel: string) => fs.readFileSync(path.join(RAIZ, rel), "utf8");
const rel = (abs: string) => path.relative(RAIZ, abs).split(path.sep).join("/");

function listar(dirRel: string, filtro: (f: string) => boolean): string[] {
  const out: string[] = [];
  const andar = (abs: string) => {
    for (const e of fs.readdirSync(abs, { withFileTypes: true })) {
      const p = path.join(abs, e.name);
      if (e.isDirectory()) {
        if (e.name === "node_modules" || e.name === "__tests__" || e.name === "__linha_de_base__") continue;
        andar(p);
      } else if (filtro(p)) out.push(rel(p));
    }
  };
  andar(path.join(RAIZ, dirRel));
  return out.sort();
}

type Usuario = { papel: "admin" | "usuario"; permissoes?: string[] };
const ADMIN: Usuario = { papel: "admin", permissoes: [] };
const USUARIO_SEM_NADA: Usuario = { papel: "usuario", permissoes: [] };
const com = (...p: Permissao[]): Usuario => ({ papel: "usuario", permissoes: p });

// Para um predicado, quais chaves ISOLADAS (usuário comum com só aquela chave) liberam.
function chavesQueLiberam(pred: (u: Usuario) => boolean): string[] {
  return PERMISSOES_VALIDAS.filter((k) => pred(com(k)));
}

// ---------------------------------------------------------------------------
// 1) Catálogo de chaves e perfis (funções puras)
// ---------------------------------------------------------------------------
describe("catálogo de permissões (src/lib/permissoes.ts)", () => {
  it("lista exata e ordenada das 20 chaves", () => {
    expect(PERMISSOES_VALIDAS).toEqual([
      "previsao",
      "capacidade",
      "producao_real_apontamento",
      "producao_real_apontamentos_realizados",
      "producao_real_historico",
      "producao_real_ocorrencias",
      "ausencias_funcionarios",
      "escala_producao",
      "escala_producao_tv",
      "escala_wip_confirmar",
      "escala_relatorios",
      "escala_fechamento",
      "escala_fechamento_excecao",
      "produtos",
      "maquinas",
      "funcionarios",
      "financeiro",
      "custo_hora",
      "usuarios",
      "auditoria",
    ]);
    expect(new Set(PERMISSOES_VALIDAS).size).toBe(20);
  });

  it("agrupamento do formulário de usuário", () => {
    expect(GRUPOS_PERMISSOES.map((g) => [g.titulo, g.itens.map((i) => i.chave)])).toEqual([
      ["Produção", [
        "previsao", "capacidade", "producao_real_apontamento", "producao_real_apontamentos_realizados",
        "producao_real_historico", "producao_real_ocorrencias", "ausencias_funcionarios", "escala_producao",
        "escala_producao_tv", "escala_wip_confirmar", "escala_relatorios", "escala_fechamento", "escala_fechamento_excecao",
      ]],
      ["Cadastros", ["produtos", "maquinas", "funcionarios"]],
      ["Gestão", ["financeiro", "custo_hora"]],
      ["Administração", ["usuarios", "auditoria"]],
    ]);
  });

  it("rótulos exibidos no formulário", () => {
    expect(Object.fromEntries(GRUPOS_PERMISSOES.flatMap((g) => g.itens.map((i) => [i.chave, i.label])))).toMatchSnapshot();
  });

  it("preset 'Supervisão de produção'", () => {
    expect(PRESET_SUPERVISAO_PRODUCAO).toEqual([
      "producao_real_apontamento",
      "producao_real_apontamentos_realizados",
      "ausencias_funcionarios",
    ]);
  });

  it("o CHECK do banco (usuario_permissoes) e o catálogo TS têm as mesmas chaves iniciais + migrations que adicionam", () => {
    // A lista final do CHECK é montada por várias migrations (algumas com SQL dinâmico);
    // aqui congelamos quais migrations mexem na constraint.
    const migs = listar("supabase/migrations", (f) => f.endsWith(".sql")).filter((f) =>
      /usuario_permissoes_permissao_check|permissao text not null check/.test(ler(f))
    );
    expect(migs.map((m) => path.basename(m))).toMatchSnapshot();
  });
});

describe("temPermissao — perfis (admin / usuario)", () => {
  it("sem sessão nunca tem acesso", () => {
    for (const k of PERMISSOES_VALIDAS) {
      expect(temPermissao(null, k)).toBe(false);
      expect(temPermissao(undefined, k)).toBe(false);
    }
  });

  it("admin tem TODAS as chaves sem nenhuma linha em usuario_permissoes", () => {
    for (const k of PERMISSOES_VALIDAS) expect(temPermissao(ADMIN, k)).toBe(true);
    expect(temPermissao({ papel: "admin" }, "financeiro")).toBe(true);
  });

  it("usuário comum sem permissões não tem nada", () => {
    for (const k of PERMISSOES_VALIDAS) expect(temPermissao(USUARIO_SEM_NADA, k)).toBe(false);
    expect(temPermissao({ papel: "usuario" }, "previsao")).toBe(false);
  });

  it("cada chave libera somente ela mesma (sem hierarquia implícita)", () => {
    for (const k of PERMISSOES_VALIDAS) {
      const u = com(k);
      expect(PERMISSOES_VALIDAS.filter((x) => temPermissao(u, x))).toEqual([k]);
    }
  });

  it("perfil Supervisão de produção", () => {
    const u = com(...PRESET_SUPERVISAO_PRODUCAO);
    expect(PERMISSOES_VALIDAS.filter((x) => temPermissao(u, x))).toEqual(PRESET_SUPERVISAO_PRODUCAO);
  });

  it("temAlgumaPermissaoProducaoReal (grupo Produção Real do Sidebar)", () => {
    expect(chavesQueLiberam(temAlgumaPermissaoProducaoReal)).toEqual([
      "producao_real_apontamento",
      "producao_real_apontamentos_realizados",
      "producao_real_historico",
      "producao_real_ocorrencias",
      "ausencias_funcionarios",
    ]);
    expect(temAlgumaPermissaoProducaoReal(ADMIN)).toBe(true);
    expect(temAlgumaPermissaoProducaoReal(USUARIO_SEM_NADA)).toBe(false);
    expect(temAlgumaPermissaoProducaoReal(null)).toBe(false);
  });
});

describe("predicados derivados usados no servidor", () => {
  it("fechamento / postos / apontamento simplificado / WIP", () => {
    const tabela = {
      podeFechar: chavesQueLiberam((u) => podeFechar({ id: "x", ...u })),
      podeFecharSemContagem: chavesQueLiberam((u) => podeFecharSemContagem({ id: "x", ...u })),
      podeLerPostos: chavesQueLiberam((u) => podeLerPostos({ id: "x", ...u })),
      podeApontarNoFechamento: chavesQueLiberam((u) => podeApontarNoFechamento({ id: "x", ...u })),
      wip_ver: chavesQueLiberam((u) => autorizadoWip(u, "ver")),
      wip_alterar: chavesQueLiberam((u) => autorizadoWip(u, "confirmar")),
    };
    expect(tabela).toEqual({
      podeFechar: ["escala_fechamento"],
      podeFecharSemContagem: ["escala_fechamento_excecao"],
      podeLerPostos: ["producao_real_apontamento", "escala_fechamento"],
      podeApontarNoFechamento: ["escala_fechamento"],
      wip_ver: ["previsao", "escala_producao", "escala_wip_confirmar"],
      wip_alterar: ["escala_wip_confirmar"],
    });
    // admin sempre passa; ninguém passa sem sessão
    expect(podeFechar({ id: "a", ...ADMIN })).toBe(true);
    expect(podeFecharSemContagem({ id: "a", ...ADMIN })).toBe(true);
    expect(autorizadoWip(ADMIN, "ver")).toBe(true);
    expect(autorizadoWip(null, "ver")).toBe(false);
    expect(podeFechar(null)).toBe(false);
  });

  it("tools da Sittech Intelligence: permissões exigidas (TODAS obrigatórias)", () => {
    expect(Object.fromEntries(INTELLIGENCE_TOOLS.map((t) => [t.name, t.permissoesRequeridas]))).toMatchSnapshot();
  });
});

// ---------------------------------------------------------------------------
// 2) Leitura estática: rotas de API (src/app/api/**/route.ts)
// ---------------------------------------------------------------------------
function analisarRota(conteudo: string) {
  const metodos = [...conteudo.matchAll(/export\s+(?:async\s+function|const)\s+(GET|POST|PUT|PATCH|DELETE)\b/g)].map((m) => m[1]);
  const autenticacao: string[] = [];
  if (conteudo.includes("verificarAdminAutenticado(")) autenticacao.push("admin_ativo (verificarAdminAutenticado)");
  if (conteudo.includes("autenticarRequisicaoIntelligence(")) autenticacao.push("sessao_usuario_ativo (autenticarRequisicaoIntelligence)");
  if (conteudo.includes("autorizarWorker(")) autenticacao.push("worker (CRON_SECRET ou token do agendador)");
  else if (/CRON_SECRET/.test(conteudo) && /timingSafeEqual|Bearer \$\{segredo\}/.test(conteudo)) autenticacao.push("worker (CRON_SECRET)");
  const chavesDiretas = [...new Set([...conteudo.matchAll(/temPermissao\(\s*auth\.usuario\s*,\s*"(\w+)"\s*\)/g)].map((m) => m[1]))].sort();
  const delegadas = [...new Set([...conteudo.matchAll(/\b(acao[A-Z]\w*|verWip|confirmarWip|ajustarWip|criarControleWip|ativarControleWip|executarConversaIntelligence)\(/g)].map((m) => m[1]))].sort();
  const respostasNegadas = (conteudo.match(/status:\s*(401|403)\b/g) || []).map((s) => s.replace(/\D/g, ""));
  return { metodos, autenticacao, chavesDiretas, delegadas, respostasNegadas };
}

describe("rotas de API — checagem de autenticação/permissão", () => {
  const rotas = listar("src/app/api", (f) => f.endsWith(`${path.sep}route.ts`));

  it("lista de rotas de API existentes", () => {
    expect(rotas).toMatchSnapshot();
  });

  it("toda rota tem autenticação no servidor", () => {
    for (const r of rotas) {
      const a = analisarRota(ler(r));
      expect({ rota: r, temAutenticacao: a.autenticacao.length > 0 }).toEqual({ rota: r, temAutenticacao: true });
    }
  });

  it("mapa rota → métodos, autenticação, chaves exigidas e funções que checam", () => {
    expect(Object.fromEntries(rotas.map((r) => [r, analisarRota(ler(r))]))).toMatchSnapshot();
  });

  it("rotas sensíveis continuam exigindo a chave certa (contrato explícito)", () => {
    const exige = (r: string) => analisarRota(ler(r)).chavesDiretas;
    expect(exige("src/app/api/escala/gerar/route.ts")).toEqual(["escala_producao"]);
    expect(exige("src/app/api/escala/reprocessar/route.ts")).toEqual(["escala_producao"]);
    expect(exige("src/app/api/escala/relatorios/route.ts")).toEqual(["escala_relatorios"]);
    expect(exige("src/app/api/escala/relatorios/arquivo/route.ts")).toEqual(["escala_relatorios"]);
    expect(exige("src/app/api/escala/relatorios/[id]/pdf/route.ts")).toEqual(["escala_relatorios"]);
    expect(exige("src/app/api/escala/simular-cobertura/route.ts")).toEqual(["escala_producao", "previsao"]);
    expect(exige("src/app/api/push/notify-ocorrencia/route.ts")).toEqual(["producao_real_ocorrencias"]);
    expect(ler("src/app/api/admin/usuarios/route.ts")).toContain("verificarAdminAutenticado(request)");
    expect(ler("src/app/api/admin/usuarios/[id]/reset-senha/route.ts")).toContain("verificarAdminAutenticado(request)");
  });

  it("helpers de autorização do servidor mantêm a checagem", () => {
    const http = ler("src/lib/escala/fechamento/http.ts");
    expect((http.match(/if \(!podeFechar\(u\)\) return \{ status: 403/g) || []).length).toBe(4); // abrir, reabrir, confirmar, retry
    expect(http).toContain('if (lido.entrada.excecao && !podeFecharSemContagem(u)) return { status: 403');
    expect((http.match(/!temPermissao\(u, "escala_fechamento"\) && !temPermissao\(u, "escala_producao"\) && !temPermissao\(u, "escala_producao_tv"\) && !temPermissao\(u, "producao_real_apontamento"\)\) return \{ status: 403/g) || []).length).toBe(2); // estado, selo
    expect(ler("src/lib/escala/fechamento/httpPostos.ts")).toContain("if (!podeLerPostos(u)) return { status: 403");
    expect((ler("src/lib/escala/fechamento/httpApontamentos.ts").match(/if \(!podeApontarNoFechamento\(u\)\) return \{ status: 403/g) || []).length).toBe(2);
    const wip = ler("src/lib/escala/wipServico.ts");
    expect((wip.match(/exigir\(usuario, "(\w+)"\)/g) || []).sort()).toMatchSnapshot();
    const sup = ler("src/lib/supabase-admin.ts");
    expect(sup).toContain('perfil.papel !== "admin") return null');
    const auth = ler("src/features/intelligence/auth.ts");
    expect(auth).toContain("if (perfilError || !perfil || !perfil.ativo) return null;");
    expect(ler("src/features/intelligence/tools/index.ts")).toContain("if (!usuarioTemTodasPermissoes(ctx.usuario, tool.permissoesRequeridas))");
  });
});

// ---------------------------------------------------------------------------
// 3) Leitura estática: interface (guardas de página, Sidebar, botões)
// ---------------------------------------------------------------------------
function chavesNoTrecho(s: string): string[] {
  const k = [...s.matchAll(/temPermissao\([^,]+,\s*"(\w+)"\)/g)].map((m) => m[1]);
  if (/temAlgumaPermissaoProducaoReal\(/.test(s)) k.push("<algumaProducaoReal>");
  if (/papel\s*===\s*"admin"/.test(s)) k.push("<admin>");
  return k;
}

describe("interface — onde a permissão é checada", () => {
  it("Sidebar: destino → condição que o exibe", () => {
    const linhas = ler("src/components/shell/Sidebar.tsx").split("\n");
    let ultimaCond: string[] = [];
    const mapa: Record<string, string[]> = {};
    for (const l of linhas) {
      const c = chavesNoTrecho(l);
      if (c.length) ultimaCond = c;
      const destino = /href="([^"]+)"/.exec(l)?.[1] ?? (/onNavigateTab\("(\w+)"\)/.exec(l) ? `/?aba=${/onNavigateTab\("(\w+)"\)/.exec(l)![1]}` : null);
      if (destino) mapa[destino] = [...new Set([...(mapa[destino] ?? []), ...ultimaCond])];
    }
    expect(mapa).toMatchSnapshot();
  });

  it("arquivos de UI que checam permissão (chaves, AcessoNegado, checagens de admin)", () => {
    const arquivos = [...listar("src/features", (f) => /\.tsx?$/.test(f)), ...listar("src/app", (f) => /page\.tsx$/.test(f)), ...listar("src/components", (f) => /\.tsx?$/.test(f))]
      .filter((f) => !f.startsWith("src/app/api/"));
    const mapa: Record<string, { chaves: string[]; acessoNegado: boolean; checagensAdmin: number }> = {};
    for (const f of arquivos) {
      const c = ler(f);
      const chaves = [...new Set([...c.matchAll(/temPermissao\([^,()]+(?:\([^)]*\))?[^,()]*,\s*"(\w+)"\)/g)].map((m) => m[1]))].sort();
      const acessoNegado = /<AcessoNegado\s*\/>/.test(c);
      const checagensAdmin = (c.match(/usuarioLogado\??\.papel\s*[!=]==\s*"admin"|ehAdmin/g) || []).length;
      if (chaves.length || acessoNegado || checagensAdmin) mapa[f] = { chaves, acessoNegado, checagensAdmin };
    }
    expect(mapa).toMatchSnapshot();
  });

  it("páginas com guarda <AcessoNegado /> (bloqueio por URL direta)", () => {
    const guardas = {
      "src/features/ausencias/AusenciasPage.tsx": "ausencias_funcionarios",
      "src/features/capacidade/CapacidadeSemanalPage.tsx": "capacidade",
      "src/features/custo-hora/CustoHoraPage.tsx": "custo_hora",
      "src/features/maquinas/MaquinasPage.tsx": "maquinas",
      "src/features/previsao/PrevisaoSemanalPage.tsx": "previsao",
      "src/features/producao-real/ApontamentosRealizadosPage.tsx": "producao_real_apontamentos_realizados",
      "src/features/producao-real/ProducaoRealPainelPage.tsx": "producao_real_apontamento",
      "src/features/producao-real/desvios/DesviosPage.tsx": "producao_real_historico",
      "src/features/producao-real/funcionarios/FuncionariosPage.tsx": "producao_real_historico",
      "src/features/producao-real/indicadores/IndicadoresProducaoPage.tsx": "producao_real_historico",
      "src/features/producao-real/paradas/ParadasPage.tsx": "producao_real_historico",
      "src/features/producao-real/visao-geral/VisaoGeralPage.tsx": "producao_real_historico",
      "src/features/produtos/ProdutosPage.tsx": "produtos",
    } as const;
    for (const [arq, chave] of Object.entries(guardas)) {
      const c = ler(arq);
      expect(c, arq).toContain(`if (!temPermissao(auth.usuarioLogado, "${chave}")) {`);
      expect(c, arq).toMatch(/<AcessoNegado\s*\/>/);
    }
    const valid = ler("src/features/producao-real/validacao-previsao/ValidacaoPrevisaoPage.tsx");
    expect(valid).toContain('if (!temPermissao(auth.usuarioLogado, "previsao") || !temPermissao(auth.usuarioLogado, "producao_real_historico")) {');
    expect(ler("src/features/escala/EscalaProducaoPage.tsx")).toContain('const podeOperar = temPermissao(auth.usuarioLogado, "escala_producao");');
    expect(ler("src/features/relatorios/RelatoriosPage.tsx")).toContain('const permitido = temPermissao(auth.usuarioLogado, "escala_relatorios");');
    expect(ler("src/features/escala/tv/EscalaTvPage.tsx")).toContain('const permitido = temPermissao(auth.usuarioLogado, "escala_producao_tv") || temPermissao(auth.usuarioLogado, "escala_producao");');
  });

  it("monólito legado (/): abas renderizadas por ?aba= — congela quais abas TÊM e quais NÃO têm guarda própria", () => {
    const c = ler("src/features/legacy/SittechApp.tsx");
    const abas = [...new Set([...c.matchAll(/\{abaAtiva === "(\w+)"( && [^(]*?)?\s*&& \(/g)].map((m) => `${m[1]}${m[2] ? m[2].replace(/\s+/g, " ") : ""}`))].sort();
    expect(abas).toMatchSnapshot();
    expect(c).toContain('{abaAtiva === "usuarios" && usuarioLogado?.papel === "admin" && (');
  });

  it("modo privado é só visual (formatBRL mascara no cliente)", () => {
    const f = ler("src/lib/format.ts");
    expect(f).toContain('if (modoPrivadoAtivo) return "R$ ••••";');
  });

  it("páginas /dev/* bloqueadas em produção (notFound)", () => {
    for (const p of ["src/app/dev/fechamento/page.tsx", "src/app/dev/apontamento-simplificado/page.tsx", "src/app/dev/tv-metas/page.tsx"]) {
      expect(ler(p), p).toMatch(/if \(process\.env\.NODE_ENV === "production"\) \{\s*notFound\(\);/);
    }
  });
});

// ---------------------------------------------------------------------------
// 4) Leitura estática: RLS e funções SQL (supabase/migrations/*.sql)
// ---------------------------------------------------------------------------
function semComentarios(sql: string) {
  return sql.replace(/--[^\n]*/g, (m) => " ".repeat(m.length));
}

function resumoCondicao(b: string): string {
  const t: string[] = [];
  if (/is_admin\(\)/.test(b)) t.push("admin");
  for (const m of b.matchAll(/has_permissao\('(\w+)'\)/g)) if (!t.includes(m[1])) t.push(m[1]);
  if (/is_usuario_ativo\(\)/.test(b)) t.push("qualquer_usuario_ativo");
  if (/auth\.uid\(\)/.test(b)) t.push("proprio_usuario (auth.uid)");
  if (/bucket_id\s*=\s*'([\w-]+)'/.test(b)) t.push(`bucket:${/bucket_id\s*=\s*'([\w-]+)'/.exec(b)![1]}`);
  return t.join(" | ") || "OUTRA";
}

function politicasFinais() {
  const pol = new Map<string, string>();
  for (const f of listar("supabase/migrations", (x) => x.endsWith(".sql"))) {
    const src = semComentarios(ler(f));
    const ev: { i: number; tipo: "c" | "d"; nome: string; tabela: string; corpo?: string }[] = [];
    for (const m of src.matchAll(/drop\s+policy\s+(?:if\s+exists\s+)?"?([\w ]+?)"?\s+on\s+([\w."]+)/gi)) ev.push({ i: m.index!, tipo: "d", nome: m[1], tabela: m[2] });
    for (const m of src.matchAll(/create\s+policy\s+"?([\w ]+?)"?\s+on\s+([\w."]+)([\s\S]*?);/gi)) ev.push({ i: m.index!, tipo: "c", nome: m[1], tabela: m[2], corpo: m[3] });
    ev.sort((a, b) => a.i - b.i);
    for (const e of ev) {
      const tabela = e.tabela.replace(/"/g, "").replace(/^public\./, "");
      const chave = `${tabela} :: ${e.nome}`;
      if (e.tipo === "d") pol.delete(chave);
      else {
        const corpo = e.corpo!.replace(/\s+/g, " ");
        const cmd = (/\bfor\s+(all|select|insert|update|delete)\b/i.exec(corpo)?.[1] ?? "all").toLowerCase();
        pol.set(chave, `${cmd} -> ${resumoCondicao(corpo)}`);
      }
    }
  }
  return Object.fromEntries([...pol.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

function funcoesComChecagem() {
  const fns = new Map<string, string>();
  for (const f of listar("supabase/migrations", (x) => x.endsWith(".sql"))) {
    const src = semComentarios(ler(f));
    for (const m of src.matchAll(/drop\s+function\s+(?:if\s+exists\s+)?(?:public\.)?(\w+)\s*\(/gi)) fns.delete(m[1]);
    for (const m of src.matchAll(/create\s+(?:or\s+replace\s+)?function\s+(?:public\.)?(\w+)\s*\(([\s\S]*?)\)\s*returns([\s\S]*?)(\$\w*\$)([\s\S]*?)\4/gi)) {
      const nome = m[1];
      const corpo = m[5];
      const secdef = /security\s+definer/i.test(m[3]) || new RegExp(`alter\\s+function\\s+(?:public\\.)?${nome}\\s*\\([^)]*\\)\\s+security\\s+definer`, "i").test(src);
      const checks: string[] = [];
      if (/is_admin\(\)/.test(corpo)) checks.push("admin");
      for (const p of [...new Set([...corpo.matchAll(/has_permissao\('(\w+)'\)/g)].map((x) => x[1]))].sort()) checks.push(p);
      if (/escala_pode_operar\(\)/.test(corpo)) checks.push("escala_pode_operar()");
      if (/regularizacao_exigir\(/.test(corpo)) checks.push("regularizacao_exigir()");
      if (/is_usuario_ativo\(\)/.test(corpo)) checks.push("usuario_ativo");
      if (!checks.length && !secdef) { fns.delete(nome); continue; }
      fns.set(nome, `${secdef ? "SECURITY DEFINER" : "invoker"}: ${checks.join(", ") || "sem checagem de permissão no corpo"}`);
    }
  }
  return Object.fromEntries([...fns.entries()].sort(([a], [b]) => a.localeCompare(b)));
}

describe("banco — RLS e funções (estado final das migrations)", () => {
  it("helpers de autorização SQL", () => {
    const base = semComentarios(ler("supabase/migrations/20260901201137_rls_policies.sql"));
    expect(base).toMatch(/u\.auth_user_id = auth\.uid\(\) and u\.ativo = true and u\.papel = 'admin'/);
    const perm = semComentarios(ler("supabase/migrations/20260902190000_permissoes_por_usuario.sql"));
    expect(perm).toMatch(/select public\.is_admin\(\) or exists \(/);
    expect(perm).toMatch(/u\.auth_user_id = auth\.uid\(\) and u\.ativo = true and up\.permissao = p_permissao/);
  });

  it("políticas RLS finais (tabela :: política → comando -> condição)", () => {
    expect(politicasFinais()).toMatchSnapshot();
  });

  it("funções SQL SECURITY DEFINER e/ou com checagem de permissão no corpo", () => {
    expect(funcoesComChecagem()).toMatchSnapshot();
  });

  it("chaves de permissão citadas em has_permissao() existem no catálogo TS", () => {
    const usadas = new Set<string>();
    for (const f of listar("supabase/migrations", (x) => x.endsWith(".sql"))) for (const m of ler(f).matchAll(/has_permissao\('(\w+)'\)/g)) usadas.add(m[1]);
    const desconhecidas = [...usadas].filter((k) => !PERMISSOES_VALIDAS.includes(k as Permissao)).sort();
    expect(desconhecidas).toEqual([]);
    // chaves do catálogo nunca citadas no banco (só UI/API) — congeladas
    expect(PERMISSOES_VALIDAS.filter((k) => !usadas.has(k)).sort()).toMatchSnapshot();
  });
});
