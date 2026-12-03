import { describe, expect, it } from "vitest";
import { temPermissao, temAlgumaPermissaoProducaoReal, PERMISSOES_VALIDAS } from "@/lib/permissoes";
import {
  ITENS_NAV, CONTEXTOS, contextoDaRota, contextosVisiveis, entradaDoContexto, gruposDoContexto, itemAtual,
  itensAdministracao, itensVisiveis, trilhaDe, type UsuarioNav,
} from "../mapa";

// ORÁCULO: as condições do Sidebar ANTERIOR (Fase 2, Sidebar.tsx linhas 155-306), copiadas literalmente.
// Grupo && item, exatamente como estava aninhado no JSX.
function visiveisNoMenuAntigo(u: UsuarioNav): Set<string> {
  const tp = (k: Parameters<typeof temPermissao>[1]) => temPermissao(u, k);
  const s = new Set<string>(["inicio"]);
  const gestao = tp("financeiro") || tp("funcionarios") || tp("produtos") || tp("maquinas") || tp("custo_hora");
  if (gestao) {
    if (tp("financeiro")) s.add("custos");
    if (tp("funcionarios")) s.add("funcionarios");
    if (tp("produtos")) s.add("produtos");
    if (tp("maquinas")) s.add("maquinas");
    if (tp("custo_hora")) s.add("horaEmpresa");
  }
  if (tp("financeiro")) { s.add("faturamento"); s.add("bi"); }
  if (tp("previsao") || tp("capacidade")) {
    if (tp("previsao")) s.add("previsao");
    if (tp("capacidade")) s.add("capacidade");
  }
  if (tp("escala_producao") || tp("escala_producao_tv")) {
    if (tp("escala_producao")) s.add("escalaProducao");
    if (tp("escala_producao") || tp("escala_producao_tv")) s.add("escalaProducaoTv");
  }
  if (tp("escala_relatorios")) s.add("relatorios");
  if (temAlgumaPermissaoProducaoReal(u)) {
    if (tp("producao_real_apontamento")) s.add("producaoRealPainel");
    if (tp("producao_real_apontamentos_realizados")) s.add("producaoRealApontamentos");
    if (tp("producao_real_historico")) ["prVisaoGeral", "prIndicadores", "prFuncionarios", "prDesvios", "prParadas"].forEach((x) => s.add(x));
    if (tp("previsao") && tp("producao_real_historico")) s.add("prValidacao");
    if (tp("ausencias_funcionarios")) s.add("prAusencias");
    s.add("prDadosImportados");
  }
  if (u?.papel === "admin") { s.add("usuarios"); s.add("importar"); }
  return s;
}

// Rotas/abas do inventário funcional (docs/precision-ui/inventario 01-03, mapa de rotas)
const ROTAS_INVENTARIO = [
  "/produtos", "/maquinas", "/custo-hora", "/previsao", "/capacidade", "/escala-producao", "/escala-producao/tv", "/relatorios",
  "/producao-real", "/producao-real/apontamentos", "/producao-real/visao-geral", "/producao-real/indicadores",
  "/producao-real/funcionarios", "/producao-real/desvios", "/producao-real/paradas", "/producao-real/validacao-previsao",
  "/producao-real/ausencias",
];
const ABAS_LEGADO = ["inicio", "custos", "funcionarios", "faturamento", "bi", "usuarios", "importar", "prDadosImportados"];

const CHAVES: string[] = PERMISSOES_VALIDAS;

describe("menu novo × menu antigo: mesma visibilidade, item a item", () => {
  it("todas as combinações das chaves que o menu usa (65.536) + admin + sem sessão", () => {
    const usadas = [
      "financeiro", "funcionarios", "produtos", "maquinas", "custo_hora", "previsao", "capacidade", "escala_producao",
      "escala_producao_tv", "escala_relatorios", "producao_real_apontamento", "producao_real_apontamentos_realizados",
      "producao_real_historico", "producao_real_ocorrencias", "ausencias_funcionarios", "escala_fechamento",
    ];
    for (let m = 0; m < 1 << usadas.length; m++) {
      const permissoes = usadas.filter((_, i) => m & (1 << i));
      const u: UsuarioNav = { papel: "usuario", permissoes };
      const novo = new Set(itensVisiveis(u).map((i) => i.id));
      const antigo = visiveisNoMenuAntigo(u);
      if (novo.size !== antigo.size || [...novo].some((x) => !antigo.has(x))) {
        throw new Error(`divergência com ${JSON.stringify(permissoes)}: novo=${[...novo]} antigo=${[...antigo]}`);
      }
    }
    for (const u of [{ papel: "admin" as const, permissoes: [] }, null, undefined, { papel: "usuario" as const, permissoes: CHAVES }]) {
      expect(new Set(itensVisiveis(u).map((i) => i.id))).toEqual(visiveisNoMenuAntigo(u));
    }
  });

  it("chaves sem item de menu (usuarios, auditoria, wip, fechamento) não liberam nada além do Início", () => {
    for (const k of ["usuarios", "auditoria", "escala_wip_confirmar", "escala_fechamento", "escala_fechamento_excecao"]) {
      expect(itensVisiveis({ papel: "usuario", permissoes: [k] }).map((i) => i.id)).toEqual(["inicio"]);
    }
  });
});

describe("distribuição por contexto", () => {
  it("cada módulo está em exatamente um contexto (ou na Administração) e todo destino do inventário tem item", () => {
    const ids = ITENS_NAV.map((i) => i.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const i of ITENS_NAV) expect(i.contexto === null ? i.grupo === "Administração" : CONTEXTOS.some((c) => c.id === i.contexto)).toBe(true);
    for (const r of ROTAS_INVENTARIO) expect(ITENS_NAV.some((i) => i.href === r), r).toBe(true);
    for (const a of ABAS_LEGADO) expect(ITENS_NAV.some((i) => i.id === a && i.legado), a).toBe(true);
    expect(ITENS_NAV).toHaveLength(ROTAS_INVENTARIO.length + ABAS_LEGADO.length);
  });

  it("link direto abre no contexto certo (rota e ?aba= do legado)", () => {
    const esperado: Record<string, string> = {
      "/produtos": "gestao", "/maquinas": "gestao", "/custo-hora": "gestao", "/producao-real/visao-geral": "gestao",
      "/producao-real/indicadores": "gestao", "/producao-real/funcionarios": "gestao", "/producao-real/desvios": "gestao",
      "/producao-real/paradas": "gestao", "/producao-real/validacao-previsao": "gestao",
      "/previsao": "planejamento", "/capacidade": "planejamento", "/escala-producao": "planejamento", "/escala-producao/tv": "planejamento", "/relatorios": "planejamento",
      "/producao-real": "operacao", "/producao-real/apontamentos": "operacao", "/producao-real/ausencias": "operacao",
    };
    for (const [rota, ctx] of Object.entries(esperado)) expect(contextoDaRota(rota, "qualquer"), rota).toBe(ctx);
    expect(contextoDaRota("/producao-real/", "x")).toBe("operacao");
    expect(itemAtual("/escala-producao/tv", "escalaProducao")?.id).toBe("escalaProducaoTv"); // rota mais longa vence
    expect(contextoDaRota("/relatorios/escala/verificar/abc", "x")).toBe("planejamento");
    for (const aba of ["inicio", "custos", "funcionarios", "faturamento", "bi", "prDadosImportados", "usuarios", "importar", "desconhecida"]) {
      expect(contextoDaRota("/", aba), aba).toBe("gestao");
    }
    expect(itemAtual("/", "custos")?.id).toBe("custos");
  });

  it("perfis de teste: contextos e itens esperados", () => {
    const usuario1 = { papel: "usuario" as const, permissoes: ["ausencias_funcionarios", "producao_real_apontamento", "producao_real_apontamentos_realizados", "producao_real_ocorrencias"] };
    const usuario2 = { papel: "usuario" as const, permissoes: ["escala_fechamento", "producao_real_apontamento", "producao_real_apontamentos_realizados", "producao_real_ocorrencias"] };
    const semperm = { papel: "usuario" as const, permissoes: [] };
    expect(contextosVisiveis(usuario1).map((c) => c.id)).toEqual(["gestao", "operacao"]);
    expect(gruposDoContexto("operacao", usuario1).flatMap((g) => g.itens.map((i) => i.rotulo))).toEqual(["Apontamento", "Apontamentos realizados", "Faltas e Ausências"]);
    expect(gruposDoContexto("gestao", usuario1).flatMap((g) => g.itens.map((i) => i.rotulo))).toEqual(["Início", "Dados importados"]);
    expect(gruposDoContexto("operacao", usuario2).flatMap((g) => g.itens.map((i) => i.rotulo))).toEqual(["Apontamento", "Apontamentos realizados"]);
    expect(contextosVisiveis(semperm).map((c) => c.id)).toEqual(["gestao"]);
    expect(itensVisiveis(semperm).map((i) => i.id)).toEqual(["inicio"]);
    expect(contextosVisiveis({ papel: "usuario", permissoes: ["escala_producao_tv"] }).map((c) => c.id)).toEqual(["gestao", "planejamento"]);
    expect(itensAdministracao(usuario1)).toEqual([]);
    expect(itensAdministracao({ papel: "admin", permissoes: [] }).map((i) => i.id)).toEqual(["usuarios", "importar"]);
  });

  it("entrada de cada contexto respeita a permissão", () => {
    const admin = { papel: "admin" as const, permissoes: [] };
    expect(entradaDoContexto("gestao", admin)?.id).toBe("prVisaoGeral");
    expect(entradaDoContexto("planejamento", admin)?.id).toBe("previsao");
    expect(entradaDoContexto("operacao", admin)?.id).toBe("producaoRealPainel");
    expect(entradaDoContexto("gestao", { papel: "usuario", permissoes: [] })?.id).toBe("inicio");
    expect(entradaDoContexto("planejamento", { papel: "usuario", permissoes: ["escala_producao_tv"] })?.id).toBe("escalaProducaoTv");
    expect(entradaDoContexto("operacao", { papel: "usuario", permissoes: ["ausencias_funcionarios"] })?.id).toBe("prAusencias");
    expect(entradaDoContexto("operacao", { papel: "usuario", permissoes: [] })).toBeUndefined();
  });

  it("trilha Contexto / Grupo / Página", () => {
    expect(trilhaDe(itemAtual("/producao-real/visao-geral", "prVisaoGeral"))).toEqual(["Gestão e inteligência", "Desempenho", "Visão geral"]);
    expect(trilhaDe(itemAtual("/producao-real", "producaoRealPainel"))).toEqual(["Operação", "Apontamento"]);
    expect(trilhaDe(itemAtual("/", "usuarios"))).toEqual(["Administração", "Usuários"]);
    expect(trilhaDe(itemAtual("/", "nada"))).toEqual([]);
  });
});
