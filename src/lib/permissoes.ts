// Catálogo único das permissões de módulo — mesma lista do CHECK de
// usuario_permissoes (migration 20260902190000). Fonte única pro
// formulário de usuário, pro Sidebar e pro gate de cada página: nunca
// duplicar essa lista de string em outro lugar.

export type Permissao =
  | "financeiro"
  | "produtos"
  | "maquinas"
  | "funcionarios"
  | "custo_hora"
  | "previsao"
  | "capacidade"
  | "producao_real_apontamento"
  | "producao_real_historico"
  | "producao_real_ocorrencias"
  | "producao_real_apontamentos_realizados"
  | "ausencias_funcionarios"
  | "escala_producao"
  | "escala_producao_tv"
  | "escala_wip_confirmar"
  | "escala_relatorios"
  | "escala_fechamento"
  | "escala_fechamento_excecao"
  | "usuarios"
  | "auditoria";

export interface PermissaoInfo {
  chave: Permissao;
  label: string;
}

export interface GrupoPermissoes {
  titulo: string;
  itens: PermissaoInfo[];
}

// Agrupamento exatamente como pedido no formulário — Produção / Cadastros
// / Gestão / Administração.
export const GRUPOS_PERMISSOES: GrupoPermissoes[] = [
  {
    titulo: "Produção",
    itens: [
      { chave: "previsao", label: "Previsão" },
      { chave: "capacidade", label: "Capacidade" },
      { chave: "producao_real_apontamento", label: "Produção Real — Apontamento" },
      { chave: "producao_real_apontamentos_realizados", label: "Produção Real — Apontamentos realizados" },
      { chave: "producao_real_historico", label: "Produção Real — Histórico" },
      { chave: "producao_real_ocorrencias", label: "Produção Real — Ocorrências" },
      { chave: "ausencias_funcionarios", label: "Faltas e Ausências" },
      { chave: "escala_producao", label: "Escala de Produção" },
      { chave: "escala_producao_tv", label: "Escala de Produção — TV (somente leitura)" },
      { chave: "escala_wip_confirmar", label: "Escala de Produção — Confirmar/ajustar estoque intermediário (WIP)" },
      { chave: "escala_relatorios", label: "Escala de Produção — Relatórios semanais em PDF (gerar, consultar, baixar)" },
      { chave: "escala_fechamento", label: "Escala de Produção — Fechar período (apontamentos + estoque físico + nova programação)" },
      { chave: "escala_fechamento_excecao", label: "Escala de Produção — Fechar período SEM contagem (emergência, com motivo e auditoria)" },
    ],
  },
  {
    titulo: "Cadastros",
    itens: [
      { chave: "produtos", label: "Produtos" },
      { chave: "maquinas", label: "Máquinas" },
      { chave: "funcionarios", label: "Funcionários" },
    ],
  },
  {
    titulo: "Gestão",
    itens: [
      { chave: "financeiro", label: "Financeiro" },
      { chave: "custo_hora", label: "Custo por Hora" },
    ],
  },
  {
    titulo: "Administração",
    itens: [
      { chave: "usuarios", label: "Usuários" },
      { chave: "auditoria", label: "Auditoria" },
    ],
  },
];

// Lista plana das chaves válidas — mesmos valores do CHECK da migration,
// usada pra validar o payload no Route Handler de criação de usuário.
export const PERMISSOES_VALIDAS: Permissao[] = GRUPOS_PERMISSOES.flatMap((g) => g.itens.map((i) => i.chave));

// Atalho de seleção, não um cargo — só marca essas 2 e some. O admin
// continua livre pra marcar/desmarcar qualquer permissão depois de
// aplicar, inclusive misturar com outras. Representa a supervisora
// operacional (chão de fábrica): só Apontamento + Apontamentos
// realizados — de propósito SEM producao_real_historico nem
// producao_real_ocorrencias, que liberariam Visão geral, Produtividade,
// Funcionários, Desvios, Paradas e Validação da previsão.
export const PRESET_SUPERVISAO_PRODUCAO: Permissao[] = [
  "producao_real_apontamento",
  "producao_real_apontamentos_realizados",
  "ausencias_funcionarios",
];

// papel === "admin" sempre passa, sem precisar de nenhuma linha em
// usuario_permissoes — mesma regra da RLS (is_admin() em has_permissao()).
export function temPermissao(
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined,
  permissao: Permissao
): boolean {
  if (!usuarioLogado) return false;
  if (usuarioLogado.papel === "admin") return true;
  return (usuarioLogado.permissoes || []).includes(permissao);
}

// Qualquer uma das permissões de Produção Real — usado pra decidir se o
// grupo "Produção Real" (com as sub-abas ainda não implementadas) aparece
// no Sidebar.
export function temAlgumaPermissaoProducaoReal(
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  return (
    temPermissao(usuarioLogado, "producao_real_apontamento") ||
    temPermissao(usuarioLogado, "producao_real_apontamentos_realizados") ||
    temPermissao(usuarioLogado, "producao_real_historico") ||
    temPermissao(usuarioLogado, "producao_real_ocorrencias") ||
    temPermissao(usuarioLogado, "ausencias_funcionarios")
  );
}

// Painel financeiro do Início (lucro, faturamento, imposto, custo total, ponto de
// equilíbrio, meta semanal, previsto/realizado da semana em R$, custos): só admin
// ou Financeiro — a mesma regra do card "Meta semanal" do Sidebar. Os demais
// perfis continuam entrando no Início pelas regras de rota de sempre (não muda
// redirecionamento nem acesso a rota), mas veem só o aviso e as contagens.
// Segurança 03/12: antes a tela usava a regra do PREÇO (admin, financeiro,
// produtos, previsao), e perfis Produtos/Previsão sem Financeiro viam meta e
// custos (estes como "R$ 0,00", pela RLS de custos).
// Segurança 04/12 (auditoria pós-V15): custo de produção, margem e lucro/hora só para admin ou quem tem
// Financeiro E Custo por hora. O custo vem dos salários (RLS: só custo_hora) e dos custos fixos (custo_hora ou
// financeiro): sem as duas permissões o custo sai incompleto (0) e a tela mostraria "R$ 0,00" de custo e margem de
// 100%. Sem Financeiro, a regra do usuário é não mostrar rentabilidade. Só apresentação: nenhum cálculo muda.
export function podeVerCustoEMargem(
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  return temPermissao(usuarioLogado, "financeiro") && temPermissao(usuarioLogado, "custo_hora");
}

export function podeVerPainelFinanceiro(
  usuarioLogado: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  return temPermissao(usuarioLogado, "financeiro");
}
