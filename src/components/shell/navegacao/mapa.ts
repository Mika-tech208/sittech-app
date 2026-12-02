// Mapa da navegação global (Precision UI — Fase 3).
//
// Fonte ÚNICA de verdade de "qual módulo fica em qual contexto, em qual rota, com qual permissão".
// As regras de visibilidade são CÓPIA LITERAL das condições do Sidebar anterior (Sidebar.tsx até a
// Fase 2): mesmas chaves, mesmo `temPermissao` (admin sempre passa), mesmo `papel === "admin"` para
// Administração e o mesmo `temAlgumaPermissaoProducaoReal` para "Dados importados". O menu continua
// sendo só atalho: cada página mantém a sua própria guarda (AcessoNegado) e a RLS no banco.
//
// O contexto ativo é derivado da ROTA (pathname) — e, no monólito legado "/", da aba ativa (`?aba=`
// lida na entrada e depois estado local, como sempre foi). Link direto abre no contexto certo.

import type { LucideIcon } from "lucide-react";
import {
  Home, LayoutGrid, Activity, AlertTriangle, PauseCircle, ClipboardCheck, Users, Package, Wallet, Clock,
  Receipt, LineChart, Cog, UserRound, Database, CalendarClock, Gauge, CalendarRange, FileText, Tv,
  ClipboardList, UserX, UserCog, Upload, ListChecks,
} from "lucide-react";
import { temPermissao, temAlgumaPermissaoProducaoReal } from "@/lib/permissoes";

export type UsuarioNav = { papel: "admin" | "usuario"; permissoes?: string[]; nome?: string } | null | undefined;

export type ContextoId = "gestao" | "planejamento" | "operacao";

export interface Contexto {
  id: ContextoId;
  nome: string;
  /** rótulo curto (tablet e abas da gaveta) */
  curto: string;
}

export const CONTEXTOS: Contexto[] = [
  { id: "gestao", nome: "Gestão e inteligência", curto: "Gestão" },
  { id: "planejamento", nome: "Planejamento industrial", curto: "Planejamento" },
  { id: "operacao", nome: "Operação", curto: "Operação" },
];

export interface ItemNav {
  /** chave da aba — a MESMA `abaAtiva` que cada página já passa ao Sidebar */
  id: string;
  rotulo: string;
  icone: LucideIcon;
  /** null = Administração (rodapé do menu, vale em todos os contextos) */
  contexto: ContextoId | null;
  grupo: string | null;
  /** rota real do Next.js (navega com <Link>) */
  href?: string;
  /** item que ainda vive no monólito: navega por onNavigateTab (no "/" troca o estado; nas rotas migradas vai para "/?aba=<id>") */
  legado?: true;
  /** descrição da regra, só para documentação/testes */
  regra: string;
  visivel: (u: UsuarioNav) => boolean;
}

const tp = temPermissao;

export const ITENS_NAV: ItemNav[] = [
  // ---------------- Gestão e inteligência ----------------
  { id: "inicio", rotulo: "Início", icone: Home, contexto: "gestao", grupo: null, legado: true, regra: "sempre (sem permissão)", visivel: () => true },

  { id: "prVisaoGeral", rotulo: "Visão geral", icone: LayoutGrid, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/visao-geral", regra: "producao_real_historico", visivel: (u) => tp(u, "producao_real_historico") },
  { id: "prIndicadores", rotulo: "Produtividade", icone: Activity, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/indicadores", regra: "producao_real_historico", visivel: (u) => tp(u, "producao_real_historico") },
  { id: "prDesvios", rotulo: "Desvios", icone: AlertTriangle, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/desvios", regra: "producao_real_historico", visivel: (u) => tp(u, "producao_real_historico") },
  { id: "prParadas", rotulo: "Paradas", icone: PauseCircle, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/paradas", regra: "producao_real_historico", visivel: (u) => tp(u, "producao_real_historico") },
  { id: "prValidacao", rotulo: "Validação da previsão", icone: ListChecks, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/validacao-previsao", regra: "previsao E producao_real_historico", visivel: (u) => tp(u, "previsao") && tp(u, "producao_real_historico") },
  { id: "prFuncionarios", rotulo: "Funcionários (produção)", icone: Users, contexto: "gestao", grupo: "Desempenho", href: "/producao-real/funcionarios", regra: "producao_real_historico", visivel: (u) => tp(u, "producao_real_historico") },

  { id: "produtos", rotulo: "Produtos", icone: Package, contexto: "gestao", grupo: "Economia", href: "/produtos", regra: "produtos", visivel: (u) => tp(u, "produtos") },
  { id: "custos", rotulo: "Custos mensais", icone: Wallet, contexto: "gestao", grupo: "Economia", legado: true, regra: "financeiro", visivel: (u) => tp(u, "financeiro") },
  { id: "horaEmpresa", rotulo: "Custo por hora", icone: Clock, contexto: "gestao", grupo: "Economia", href: "/custo-hora", regra: "custo_hora", visivel: (u) => tp(u, "custo_hora") },
  { id: "faturamento", rotulo: "Faturamento mensal", icone: Receipt, contexto: "gestao", grupo: "Economia", legado: true, regra: "financeiro", visivel: (u) => tp(u, "financeiro") },
  { id: "bi", rotulo: "Análise de faturamento", icone: LineChart, contexto: "gestao", grupo: "Economia", legado: true, regra: "financeiro", visivel: (u) => tp(u, "financeiro") },

  { id: "maquinas", rotulo: "Máquinas", icone: Cog, contexto: "gestao", grupo: "Cadastros", href: "/maquinas", regra: "maquinas", visivel: (u) => tp(u, "maquinas") },
  { id: "funcionarios", rotulo: "Funcionários", icone: UserRound, contexto: "gestao", grupo: "Cadastros", legado: true, regra: "funcionarios", visivel: (u) => tp(u, "funcionarios") },

  { id: "prDadosImportados", rotulo: "Dados importados", icone: Database, contexto: "gestao", grupo: "Dados", legado: true, regra: "qualquer permissão de Produção Real (temAlgumaPermissaoProducaoReal)", visivel: (u) => temAlgumaPermissaoProducaoReal(u) },

  // ---------------- Planejamento industrial ----------------
  { id: "previsao", rotulo: "Previsão semanal", icone: CalendarClock, contexto: "planejamento", grupo: "Semana", href: "/previsao", regra: "previsao", visivel: (u) => tp(u, "previsao") },
  { id: "capacidade", rotulo: "Capacidade semanal", icone: Gauge, contexto: "planejamento", grupo: "Semana", href: "/capacidade", regra: "capacidade", visivel: (u) => tp(u, "capacidade") },
  { id: "escalaProducao", rotulo: "Escala de Produção", icone: CalendarRange, contexto: "planejamento", grupo: "Escala", href: "/escala-producao", regra: "escala_producao", visivel: (u) => tp(u, "escala_producao") },
  { id: "relatorios", rotulo: "Relatórios", icone: FileText, contexto: "planejamento", grupo: "Escala", href: "/relatorios", regra: "escala_relatorios", visivel: (u) => tp(u, "escala_relatorios") },
  { id: "escalaProducaoTv", rotulo: "Modo TV", icone: Tv, contexto: "planejamento", grupo: "Escala", href: "/escala-producao/tv", regra: "escala_producao OU escala_producao_tv", visivel: (u) => tp(u, "escala_producao") || tp(u, "escala_producao_tv") },

  // ---------------- Operação ----------------
  { id: "producaoRealPainel", rotulo: "Apontamento", icone: ClipboardCheck, contexto: "operacao", grupo: null, href: "/producao-real", regra: "producao_real_apontamento", visivel: (u) => tp(u, "producao_real_apontamento") },
  { id: "producaoRealApontamentos", rotulo: "Apontamentos realizados", icone: ClipboardList, contexto: "operacao", grupo: null, href: "/producao-real/apontamentos", regra: "producao_real_apontamentos_realizados", visivel: (u) => tp(u, "producao_real_apontamentos_realizados") },
  { id: "prAusencias", rotulo: "Faltas e Ausências", icone: UserX, contexto: "operacao", grupo: null, href: "/producao-real/ausencias", regra: "ausencias_funcionarios", visivel: (u) => tp(u, "ausencias_funcionarios") },

  // ---------------- Administração (rodapé do menu e menu do usuário) ----------------
  { id: "usuarios", rotulo: "Usuários", icone: UserCog, contexto: null, grupo: "Administração", legado: true, regra: "papel = admin", visivel: (u) => u?.papel === "admin" },
  { id: "importar", rotulo: "Importar dados", icone: Upload, contexto: null, grupo: "Administração", legado: true, regra: "papel = admin", visivel: (u) => u?.papel === "admin" },
];

const POR_ID = new Map(ITENS_NAV.map((i) => [i.id, i]));
export const itemPorId = (id: string): ItemNav | undefined => POR_ID.get(id);

export const itensVisiveis = (u: UsuarioNav): ItemNav[] => ITENS_NAV.filter((i) => i.visivel(u));

/** Contextos com pelo menos um item permitido (contexto vazio não aparece). */
export function contextosVisiveis(u: UsuarioNav): Contexto[] {
  const vis = itensVisiveis(u);
  return CONTEXTOS.filter((c) => vis.some((i) => i.contexto === c.id));
}

export interface GrupoNav { grupo: string | null; itens: ItemNav[] }

/** Itens permitidos de um contexto, agrupados na ordem do mapa (grupos vazios somem). */
export function gruposDoContexto(ctx: ContextoId, u: UsuarioNav): GrupoNav[] {
  const out: GrupoNav[] = [];
  for (const i of ITENS_NAV) {
    if (i.contexto !== ctx || !i.visivel(u)) continue;
    const ult = out[out.length - 1];
    if (ult && ult.grupo === i.grupo) ult.itens.push(i);
    else out.push({ grupo: i.grupo, itens: [i] });
  }
  return out;
}

export const itensAdministracao = (u: UsuarioNav): ItemNav[] => ITENS_NAV.filter((i) => i.contexto === null && i.visivel(u));

/**
 * Item correspondente à tela atual. Rotas migradas: pela rota (mais longa que casa); "/" (monólito): pela aba ativa.
 * Se nada casar, cai na `abaAtiva` que a página passou (mesma chave de sempre).
 */
export function itemAtual(pathname: string | null | undefined, abaAtiva: string): ItemNav | undefined {
  const p = (pathname || "/").replace(/\/+$/, "") || "/";
  if (p === "/") return POR_ID.get(abaAtiva);
  let melhor: ItemNav | undefined;
  for (const i of ITENS_NAV) {
    if (!i.href) continue;
    if (p === i.href || p.startsWith(i.href + "/")) {
      if (!melhor || (melhor.href && i.href.length > melhor.href.length)) melhor = i;
    }
  }
  return melhor ?? POR_ID.get(abaAtiva);
}

/** Contexto derivado da rota atual. Administração e telas desconhecidas ficam em "Gestão e inteligência". */
export function contextoDaRota(pathname: string | null | undefined, abaAtiva: string): ContextoId {
  return itemAtual(pathname, abaAtiva)?.contexto ?? "gestao";
}

/** Destino ao escolher um contexto na barra superior: a "porta de entrada" do contexto, se permitida; senão o 1º item permitido. */
const ENTRADA: Record<ContextoId, string[]> = {
  gestao: ["prVisaoGeral", "inicio"],
  planejamento: ["previsao"],
  operacao: ["producaoRealPainel"],
};
export function entradaDoContexto(ctx: ContextoId, u: UsuarioNav): ItemNav | undefined {
  for (const id of ENTRADA[ctx]) {
    const i = POR_ID.get(id);
    if (i && i.visivel(u)) return i;
  }
  return ITENS_NAV.find((i) => i.contexto === ctx && i.visivel(u));
}

/** Trilha "Contexto / Grupo / Página" (substitui a trilha "Grupo / Página" da TopBar anterior). */
export function trilhaDe(item: ItemNav | undefined): string[] {
  if (!item) return [];
  const ctx = item.contexto ? CONTEXTOS.find((c) => c.id === item.contexto)?.nome : null;
  return [ctx, item.grupo, item.rotulo].filter((x): x is string => !!x);
}

export function iniciais(nome: string | undefined): string {
  if (!nome) return "?";
  const partes = nome.trim().split(/\s+/);
  if (partes.length === 1) return partes[0].slice(0, 2).toUpperCase();
  return (partes[0][0] + partes[partes.length - 1][0]).toUpperCase();
}
