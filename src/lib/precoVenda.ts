// V15 — preço de venda fora do alcance de quem não tem permissão.
//
// O preço (produtos.valor_unitario e previsao_itens.valor_unitario) deixa de
// ser lido junto com o resto da linha e passa a vir das VIEWS de preço
// (produtos_preco_venda, previsao_itens_preco_venda), que só devolvem linhas
// para quem pode ver preço (admin, financeiro, produtos, previsao — ver
// pode_ver_preco_venda() no banco). O formato entregue às telas não muda:
// `valorUnitario` continua número. Quem não pode ver recebe 0 (o mesmo
// "sem valor" que as telas já tratam) e a marca `precoOculto: true`, usada
// SÓ para nunca gravar esse 0 por cima do preço real.
//
// Compatibilidade de implantação: se as views ainda não existem (ou foram
// removidas pela reversão), lê a coluna da tabela como antes. Depois que a
// coluna for revogada, a tabela recusa (42501) e só a view responde.

import type { SupabaseClient } from "@supabase/supabase-js";

export const VIEW_PRECO_PRODUTOS = "produtos_preco_venda";
export const VIEW_PRECO_ITENS_PREVISAO = "previsao_itens_preco_venda";
export const TAMANHO_PAGINA_PRECO = 1000; // = max_rows padrão do PostgREST no Supabase

interface ErroPostgrest { code?: string | null; message?: string | null }

// View ainda não criada (antes da migration) ou já removida (reversão).
export function viewDePrecoAusente(erro: ErroPostgrest | null | undefined): boolean {
  if (!erro) return false;
  if (erro.code === "PGRST205" || erro.code === "42P01") return true;
  return /could not find the table|does not exist/i.test(erro.message || "");
}

type Linha = Record<string, unknown>;

async function lerPaginado(
  cliente: SupabaseClient,
  tabela: string,
  colunas: string,
  ordem: string,
  filtro?: { coluna: string; valores: string[] }
): Promise<{ linhas: Linha[]; erro: ErroPostgrest | null }> {
  const linhas: Linha[] = [];
  for (let de = 0; ; de += TAMANHO_PAGINA_PRECO) {
    let q = cliente.from(tabela).select(colunas);
    if (filtro) q = q.in(filtro.coluna, filtro.valores);
    const { data, error } = await q.order(ordem).range(de, de + TAMANHO_PAGINA_PRECO - 1);
    if (error) return { linhas: [], erro: error };
    const pagina = (data || []) as unknown as Linha[];
    linhas.push(...pagina);
    if (pagina.length < TAMANHO_PAGINA_PRECO) return { linhas, erro: null };
  }
}

async function lerPrecos(
  cliente: SupabaseClient,
  view: { nome: string; id: string },
  tabela: { nome: string; id: string },
  filtro?: { coluna: string; valores: string[] }
): Promise<Map<string, number>> {
  const mapa = new Map<string, number>();
  if (filtro && filtro.valores.length === 0) return mapa;
  let r = await lerPaginado(cliente, view.nome, `${view.id}, valor_unitario`, view.id, filtro);
  let idCol = view.id;
  if (r.erro && viewDePrecoAusente(r.erro)) {
    r = await lerPaginado(cliente, tabela.nome, `${tabela.id}, valor_unitario`, tabela.id, filtro);
    idCol = tabela.id;
  }
  if (r.erro) return mapa; // sem permissão / falha: preço tratado como oculto (nunca gravado por cima)
  for (const l of r.linhas) {
    if (l.valor_unitario === null || l.valor_unitario === undefined) continue;
    mapa.set(String(l[idCol]), Number(l.valor_unitario));
  }
  return mapa;
}

/** Preço de venda por produto_id, de todos os produtos (vazio = quem chamou não pode ver preço). */
export function lerPrecosProdutos(cliente: SupabaseClient): Promise<Map<string, number>> {
  return lerPrecos(cliente, { nome: VIEW_PRECO_PRODUTOS, id: "produto_id" }, { nome: "produtos", id: "id" });
}

/** Preço congelado por item_id das previsões indicadas (vazio = sem permissão). */
export function lerPrecosItensPrevisao(cliente: SupabaseClient, previsaoIds: string[]): Promise<Map<string, number>> {
  return lerPrecos(
    cliente,
    { nome: VIEW_PRECO_ITENS_PREVISAO, id: "item_id" },
    { nome: "previsao_itens", id: "id" },
    { coluna: "previsao_id", valores: previsaoIds }
  );
}

/** Aplica o preço lido à linha já convertida; sem preço => 0 + precoOculto. */
export function comPreco<T extends { id: string }>(obj: T, mapa: Map<string, number>): T & { valorUnitario: number; precoOculto?: true } {
  const v = mapa.get(obj.id);
  return v === undefined ? { ...obj, valorUnitario: 0, precoOculto: true } : { ...obj, valorUnitario: v };
}

/** Há item com preço oculto entre os que seriam gravados? (então a gravação é recusada) */
export function temPrecoOculto(campos: { itens?: { precoOculto?: true }[]; itensRealizados?: { precoOculto?: true }[] }): boolean {
  return [...(campos.itens || []), ...(campos.itensRealizados || [])].some((it) => it.precoOculto === true);
}

// ---------------------------------------------------------------------------------------------
// APRESENTAÇÃO (ajuste 02/12): quem não pode ver o preço NÃO vê coluna, total, card ou tooltip
// financeiro derivado dele — nunca um "R$ 0,00" artificial. O número interno (0 + precoOculto)
// continua indo para os motores sem mudança; só a TELA esconde.

/** Mesma regra de pode_ver_preco_venda() no banco: admin, financeiro, produtos ou previsao. */
export const PERMISSOES_PRECO_VENDA = ["financeiro", "produtos", "previsao"] as const;

export function podeVerPrecoVenda(
  usuario: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  if (!usuario) return false;
  if (usuario.papel === "admin") return true;
  return PERMISSOES_PRECO_VENDA.some((p) => (usuario.permissoes || []).includes(p));
}

// Segurança 04/12 (auditoria pós-V15): custo de produção, margem e lucro/hora só para admin ou quem tem
// Financeiro E Custo por hora. O custo vem dos salários (RLS: só custo_hora) e dos custos fixos (custo_hora ou
// financeiro): sem as duas permissões o custo sai incompleto (0) e a tela mostraria "R$ 0,00" de custo e margem de
// 100%. Sem Financeiro, a regra do usuário é não mostrar rentabilidade. Só apresentação: nenhum cálculo muda.
// Fica AQUI (e não em @/lib/permissoes) e não depende de temPermissao(): testes de página simulam @/lib/permissoes
// só com temPermissao (ex.: capacidade/__tests__/paginaRotasAlternativas.test.tsx), e a regra não pode sumir do mock.
export function podeVerCustoEMargem(
  usuario: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  if (!usuario) return false;
  if (usuario.papel === "admin") return true;
  const p = usuario.permissoes || [];
  return p.includes("financeiro") && p.includes("custo_hora");
}

// Fase 9 (B2/O1): custo de PESSOAL (salários + custos por funcionário) só chega a quem a RLS de `funcionarios` /
// `funcionario_custos` libera: admin, Funcionários ou Custo por hora. Sem isso a lista chega VAZIA e a tela somaria 0
// (custo de funcionários "R$ 0,00", ponto de equilíbrio e meta subestimados, "já cobre o ponto de equilíbrio" falso).
// Ausência de permissão não é zero: quem não pode ver recebe "—". Mesma regra da RLS; nenhuma permissão muda.
export function podeVerCustoPessoal(
  usuario: { papel: "admin" | "usuario"; permissoes?: string[] } | null | undefined
): boolean {
  if (!usuario) return false;
  if (usuario.papel === "admin") return true;
  const p = usuario.permissoes || [];
  return p.includes("funcionarios") || p.includes("custo_hora");
}
export const AVISO_CUSTO_PESSOAL_OCULTO = "Custo de funcionários oculto para o seu perfil: ponto de equilíbrio, meta pela margem e custo/hora da empresa não são calculados";

/** Aviso discreto mostrado no lugar dos valores ocultos. */
export const AVISO_PRECO_OCULTO = "Valores financeiros ocultos para o seu perfil";
// 04/12: perfil que vê o preço mas não o custo (sem Financeiro + Custo por hora): custo, margem e lucro/hora ocultos.
export const AVISO_CUSTO_MARGEM_OCULTOS = "Custo, margem e lucro/hora ocultos para o seu perfil";

/** Algum item da lista veio com o preço oculto? (a tela então esconde os R$ derivados dele) */
export function algumPrecoOculto(itens: readonly { precoOculto?: true }[] | null | undefined): boolean {
  return (itens || []).some((it) => it.precoOculto === true);
}

// Chaves de valor derivadas do preço de venda nas respostas do simulador da Escala
// (/api/escala/simular-cobertura): preço unitário, faturamento potencial, valor em risco e o
// valor marginal usado na ordem dos postos. Revisão 03/12 (defensiva): também o valor do posto/grupo da Escala
// (peças × preço), a receita do plano reverso e a margem por peça do plano de corte, caso algum modo do motor
// venha a incluí-los na resposta (hoje não aparecem; a remoção é inócua quando a chave não existe).
const CHAVES_VALOR_DE_VENDA = new Set([
  "valorUnitario", "valor_unitario", "valorPotencial", "valorEmRisco", "valorMarginal",
  "valorPosto", "valorGrupo", "receita", "margemPorPeca",
]);

/** Cópia profunda SEM as chaves de valor de venda (para responder a quem não pode ver preço). */
export function semValoresDeVenda<T>(obj: T): T {
  if (Array.isArray(obj)) return obj.map((x) => semValoresDeVenda(x)) as unknown as T;
  if (obj && typeof obj === "object") {
    const saida: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj as Record<string, unknown>)) {
      if (CHAVES_VALOR_DE_VENDA.has(k)) continue;
      saida[k] = semValoresDeVenda(v);
    }
    return saida as T;
  }
  return obj;
}
