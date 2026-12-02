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
