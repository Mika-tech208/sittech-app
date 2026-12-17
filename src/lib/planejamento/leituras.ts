// Leituras dos dados de planejamento (A3, Capacidade protegida). UMA ÚNICA implementação, usada:
//  - pelos hooks da tela (navegador, cliente do usuário logado: RLS e views de preço valem);
//  - pela rota protegida da Capacidade (servidor, service_role).
// Mesmas consultas, mesma ordem e mesma conversão banco -> domínio: o servidor e a tela do administrador montam
// exatamente os mesmos dados. Nada aqui calcula; só lê e converte (o que antes ficava dentro de cada hook).
// Ordem TOTAL em toda lista (desempate pelo id — D6): sem ela o banco devolve na ordem física, que muda entre leituras.
import type { SupabaseClient } from "@supabase/supabase-js";
import type { FixedCost, Funcionario, Maquina, Periodo, Previsao, PrevisaoItem, Produto, Prioridade, VariableEntry } from "@/types/domain";
import { comPreco, lerPrecosItensPrevisao, lerPrecosProdutos } from "@/lib/precoVenda";
import { produtosVisiveis } from "@/features/produto-canonico/guard";
import { lerParametrosProdutoUnico, primeiraVigencia, type ClienteGuarda } from "@/features/produto-canonico/guardaDb";
import { aplicarEncerramentosAosItens, lerEncerramentos } from "@/features/previsao/encerramento";

// ---------------------------------------------------------------- cadastros-base (useCadastrosBase)
export interface CadastrosBaseLidos {
  categorias: string[];
  operacoes: string[];
  periodos: Periodo[];
  config: { id: string; diasUteis: string; diasUteisSemana: string } | null;
}
export async function lerCadastrosBase(cliente: SupabaseClient): Promise<CadastrosBaseLidos | null> {
  const [catRes, opRes, perRes, cfgRes] = await Promise.all([
    cliente.from("categorias").select("id, nome").order("nome"),
    cliente.from("operacoes").select("id, nome").order("nome"),
    // id é a chave natural "m1".."t3" — ordenar por id já dá a ordem de exibição (M1..T3)
    cliente.from("periodos").select("id, nome, inicio, fim").order("id"),
    cliente.from("configuracoes_empresa").select("id, dias_uteis, dias_uteis_semana").limit(1).maybeSingle(),
  ]);
  if (catRes.error || opRes.error || perRes.error || cfgRes.error) return null;
  return {
    categorias: (catRes.data || []).map((c) => c.nome),
    operacoes: (opRes.data || []).map((o) => o.nome),
    // Postgres `time` volta como "HH:MM:SS"; o domínio usa "HH:MM"
    periodos: (perRes.data || []).map((p) => ({ id: p.id, nome: p.nome, inicio: String(p.inicio).slice(0, 5), fim: String(p.fim).slice(0, 5) })),
    config: cfgRes.data ? { id: cfgRes.data.id, diasUteis: String(cfgRes.data.dias_uteis), diasUteisSemana: String(cfgRes.data.dias_uteis_semana) } : null,
  };
}

// ---------------------------------------------------------------- máquinas (useMaquinas)
interface MaquinaRow { id: string; nome: string; ativo: boolean; operacoes: { nome: string } | null }
export async function lerMaquinas(cliente: SupabaseClient): Promise<Maquina[] | null> {
  const { data, error } = await cliente.from("maquinas").select("id, nome, ativo, operacoes(nome)").order("created_at").order("id");
  if (error) return null;
  return ((data || []) as unknown as MaquinaRow[]).map((m) => ({ id: m.id, nome: m.nome, operacao: m.operacoes?.nome || "", ativo: m.ativo }));
}

// ---------------------------------------------------------------- funcionários (useFuncionarios)
interface FuncionarioRow {
  id: string; nome: string; created_at: string; salario_base: number; ativo: boolean; desligado_em?: string | null;
  operacoes: { nome: string } | null; funcionario_custos: { id: string; descricao: string; valor: number }[] | null;
}
export async function lerFuncionarios(cliente: SupabaseClient): Promise<Funcionario[] | null> {
  const { data, error } = await cliente
    .from("funcionarios")
    .select("id, nome, created_at, salario_base, ativo, desligado_em, operacoes(nome), funcionario_custos(id, descricao, valor)")
    .order("created_at").order("id")
    .order("id", { referencedTable: "funcionario_custos" });
  if (error) return null;
  return ((data || []) as unknown as FuncionarioRow[]).map((f) => ({
    id: f.id, nome: f.nome, criadoEm: f.created_at, operacao: f.operacoes?.nome || "", salarioBase: Number(f.salario_base),
    ativo: f.ativo, desligadoEm: f.desligado_em ?? null,
    custos: (f.funcionario_custos || []).map((c) => ({ id: c.id, descricao: c.descricao, valor: Number(c.valor) })),
  }));
}

// ---------------------------------------------------------------- custos (useCustos)
interface FixedCostRow { id: string; descricao: string; valor: number; ativo: boolean; categorias: { nome: string } | null }
interface VariableEntryRow { id: string; mes: string; descricao: string; valor: number; categorias: { nome: string } | null }
// Uma única consulta e uma única conversão dos custos fixos, usadas pela tela (lerCustos) e pelo servidor (lerCustosFixos).
const consultaCustosFixos = (cliente: SupabaseClient) =>
  cliente.from("fixed_costs").select("id, descricao, valor, ativo, categorias(nome)").order("created_at").order("id");
const converterCustosFixos = (linhas: unknown): FixedCost[] =>
  ((linhas || []) as FixedCostRow[]).map((f) => ({
    id: f.id, descricao: f.descricao, categoria: f.categorias?.nome || "", valor: Number(f.valor), ativo: f.ativo,
  }));

export async function lerCustos(cliente: SupabaseClient): Promise<{ fixedCosts: FixedCost[]; variableEntries: VariableEntry[] } | null> {
  const [fixosRes, variaveisRes] = await Promise.all([
    consultaCustosFixos(cliente),
    cliente.from("variable_entries").select("id, mes, descricao, valor, categorias(nome)").order("created_at").order("id"),
  ]);
  if (fixosRes.error || variaveisRes.error) return null;
  return {
    fixedCosts: converterCustosFixos(fixosRes.data),
    variableEntries: ((variaveisRes.data || []) as unknown as VariableEntryRow[]).map((e) => ({
      id: e.id, mes: String(e.mes).slice(0, 7), descricao: e.descricao, categoria: e.categorias?.nome || "", valor: Number(e.valor),
    })),
  };
}

// Só os custos fixos — a ÚNICA parte dos custos que a alocação usa (fixedCosts). Usada pela rota protegida da
// Capacidade (F1): assim o service_role não precisa ler os custos variáveis (menor privilégio). Mesma consulta e
// mesma conversão de lerCustos, portanto o mesmo resultado que a tela do administrador.
export async function lerCustosFixos(cliente: SupabaseClient): Promise<FixedCost[] | null> {
  const res = await consultaCustosFixos(cliente);
  if (res.error) return null;
  return converterCustosFixos(res.data);
}

// ---------------------------------------------------------------- produtos + roteiro (useProdutos)
// V15: o preço NÃO vem nesta leitura; vem de produtos_preco_venda via lerPrecosProdutos (lib/precoVenda).
export const PRODUTO_COM_ROTEIRO_SELECT = `
  id, nome, referencia, ativo, prioridade,
  roteiro_etapas(
    id, ordem, meta_m1, meta_m2, meta_m3, meta_t1, meta_t2, meta_t3,
    operacoes(nome),
    roteiro_etapa_maquinas(maquina_id)
  )
`;
interface RoteiroEtapaRow {
  id: string; ordem: number;
  meta_m1: number; meta_m2: number; meta_m3: number; meta_t1: number; meta_t2: number; meta_t3: number;
  operacoes: { nome: string } | null; roteiro_etapa_maquinas: { maquina_id: string }[] | null;
}
export interface ProdutoRow { id: string; nome: string; referencia: string | null; ativo: boolean; prioridade: Prioridade; roteiro_etapas: RoteiroEtapaRow[] | null }
export function linhaParaProduto(p: ProdutoRow): Produto {
  return {
    id: p.id, nome: p.nome, referencia: p.referencia || "", valorUnitario: 0, // preço aplicado depois por comPreco
    ativo: p.ativo, prioridade: p.prioridade,
    roteiro: (p.roteiro_etapas || []).slice().sort((a, b) => a.ordem - b.ordem).map((e) => ({
      id: e.id,
      operacao: e.operacoes?.nome || "",
      metas: { m1: Number(e.meta_m1), m2: Number(e.meta_m2), m3: Number(e.meta_m3), t1: Number(e.meta_t1), t2: Number(e.meta_t2), t3: Number(e.meta_t3) },
      maquinasIds: (e.roteiro_etapa_maquinas || []).map((m) => m.maquina_id),
    })),
  };
}
// `lerPreco: false`: não pede o preço ao banco; os produtos saem com precoOculto.
export async function lerProdutos(cliente: SupabaseClient, lerPreco = true): Promise<Produto[] | null> {
  const [{ data, error }, precos] = await Promise.all([
    cliente.from("produtos").select(PRODUTO_COM_ROTEIRO_SELECT)
      .order("created_at").order("id")
      .order("ordem", { referencedTable: "roteiro_etapas" }).order("id", { referencedTable: "roteiro_etapas" })
      .order("maquina_id", { referencedTable: "roteiro_etapas.roteiro_etapa_maquinas" }),
    lerPreco ? lerPrecosProdutos(cliente) : Promise.resolve(new Map<string, number>()),
  ]);
  if (error) return null;
  const lista = ((data || []) as unknown as ProdutoRow[]).map((r) => comPreco(linhaParaProduto(r), precos));
  // GUARD do produto canônico (Conector 3/4 com rotas): sem NENHUMA vigência (nem planejamento antecipado nem cutover) os produtos canônicos ficam escondidos de todas as listas.
  // Tabela ausente (migration não aplicada) ou sem canônico => lista idêntica à de antes. Erro ao ler os parâmetros => tratado como "sem vigência" (esconde).
  let canonicos = new Set<string>();
  let vigencia: string | null = null;
  try {
    const c = await cliente.from("produto_canonico").select("produto_id");
    if (!c.error && c.data && c.data.length > 0) {
      canonicos = new Set((c.data as { produto_id: string }[]).map((x) => x.produto_id));
      const parametros = await lerParametrosProdutoUnico(cliente as unknown as ClienteGuarda);
      vigencia = primeiraVigencia({ cutover: null, parametros });
    }
  } catch {
    canonicos = new Set();
  }
  return produtosVisiveis(lista, canonicos, vigencia);
}

// ---------------------------------------------------------------- previsões (usePrevisoes; estado GRAVADO, sem a indisponibilidade "agora")
type TipoItem = "previsto" | "realizado";
interface PrevisaoItemRow {
  id: string; tipo: TipoItem; produto_id: string; produto_nome: string; quantidade: number;
  quantidade_adicional: number | null; adicional_atualizado_em: string | null; registrado_em: string | null; registrado_por_nome: string | null;
  previsao_item_maquinas: { etapa_id: string; maquina_id: string }[] | null;
  previsao_item_adicional_etapa: { etapa_id: string; quantidade: number }[] | null;
}
interface PrevisaoRow {
  id: string; semana_inicio: string;
  previsao_itens: PrevisaoItemRow[] | null;
  previsao_encerramentos: { produto_id: string; quantidade_original: number; adicional_original: number; encerrado_em: string; motivo: string | null; reaberto_em: string | null }[] | null;
  previsao_maquinas_indisponiveis: { maquina_id: string }[] | null;
  previsao_dias_produtivos: { dia: string; ativo: boolean }[] | null;
  previsao_equipe_semana: { funcionario_id: string; produtivo: boolean; operacao_id: string | null }[] | null;
}
const PREVISAO_SELECT = `
  id, semana_inicio,
  previsao_itens(
    id, tipo, produto_id, produto_nome, quantidade, quantidade_adicional, adicional_atualizado_em, registrado_em, registrado_por_nome,
    previsao_item_maquinas(etapa_id, maquina_id),
    previsao_item_adicional_etapa(etapa_id, quantidade)
  ),
  previsao_encerramentos(produto_id, quantidade_original, adicional_original, encerrado_em, motivo, reaberto_em),
  previsao_maquinas_indisponiveis(maquina_id),
  previsao_dias_produtivos(dia, ativo),
  previsao_equipe_semana(funcionario_id, produtivo, operacao_id)
`;
function agruparMaquinasPorEtapa(linhas: { etapa_id: string; maquina_id: string }[] | null): Record<string, string[]> {
  const mapa: Record<string, string[]> = {};
  (linhas || []).forEach((l) => {
    if (!mapa[l.etapa_id]) mapa[l.etapa_id] = [];
    mapa[l.etapa_id].push(l.maquina_id);
  });
  return mapa;
}
function linhaParaItem(i: PrevisaoItemRow, precos: Map<string, number>): PrevisaoItem {
  return comPreco({
    id: i.id, produtoId: i.produto_id, produtoNome: i.produto_nome,
    valorUnitario: 0, quantidade: Number(i.quantidade), // preço aplicado por comPreco
    maquinasPorEtapa: agruparMaquinasPorEtapa(i.previsao_item_maquinas),
    registradoEm: i.registrado_em,
    registradoPorNome: i.registrado_por_nome,
    quantidadeAdicional: Number(i.quantidade_adicional ?? 0),
    adicionalAtualizadoEm: i.adicional_atualizado_em,
    ...((i.previsao_item_adicional_etapa || []).length > 0
      ? { adicionalPorEtapa: Object.fromEntries((i.previsao_item_adicional_etapa || []).map((a) => [a.etapa_id, Number(a.quantidade)])) }
      : {}),
  }, precos);
}
function linhaParaPrevisao(p: PrevisaoRow, precos: Map<string, number>): Previsao {
  const linhas = p.previsao_itens || [];
  return {
    semanaInicio: p.semana_inicio,
    itens: aplicarEncerramentosAosItens(linhas.filter((i) => i.tipo === "previsto").map((i) => linhaParaItem(i, precos)), lerEncerramentos(p.previsao_encerramentos)),
    itensRealizados: linhas.filter((i) => i.tipo === "realizado").map((i) => linhaParaItem(i, precos)),
    maquinasIndisponiveis: (p.previsao_maquinas_indisponiveis || []).map((m) => m.maquina_id),
    diasProdutivos: (p.previsao_dias_produtivos || []).length > 0
      ? (p.previsao_dias_produtivos || []).filter((d) => d.ativo).map((d) => d.dia).sort()
      : undefined,
    equipeSemana: (p.previsao_equipe_semana || []).length > 0
      ? (p.previsao_equipe_semana || []).map((m) => ({ funcionarioId: m.funcionario_id, produtivo: m.produtivo, operacaoId: m.operacao_id }))
      : undefined,
  };
}
// `lerPreco: false`: não pede o preço ao banco — os itens saem com precoOculto (e a gravação continua recusada).
export async function lerPrevisoes(cliente: SupabaseClient, filtro?: { id: string }, lerPreco = true): Promise<Previsao[] | null> {
  const base = cliente.from("previsoes").select(PREVISAO_SELECT)
    .order("produto_id", { referencedTable: "previsao_itens" }).order("id", { referencedTable: "previsao_itens" })
    .order("etapa_id", { referencedTable: "previsao_itens.previsao_item_maquinas" }).order("maquina_id", { referencedTable: "previsao_itens.previsao_item_maquinas" })
    .order("etapa_id", { referencedTable: "previsao_itens.previsao_item_adicional_etapa" })
    .order("maquina_id", { referencedTable: "previsao_maquinas_indisponiveis" })
    .order("dia", { referencedTable: "previsao_dias_produtivos" })
    .order("funcionario_id", { referencedTable: "previsao_equipe_semana" });
  const { data, error } = filtro ? await base.eq("id", filtro.id) : await base.order("semana_inicio");
  if (error || !data) return null;
  const linhas = data as unknown as PrevisaoRow[];
  const precos = lerPreco ? await lerPrecosItensPrevisao(cliente, linhas.map((p) => p.id)) : new Map<string, number>();
  return linhas.map((p) => linhaParaPrevisao(p, precos));
}

// ---------------------------------------------------------------- máquinas indisponíveis AGORA (useMaquinasIndisponiveisAgora)
export async function lerMaquinasIndisponiveisAgora(cliente: SupabaseClient): Promise<{ maquina_id: string; origem_tipo: string }[] | null> {
  const { data, error } = await cliente.rpc("escala_maquinas_indisponiveis_agora");
  if (error) return null;
  return (data ?? []) as { maquina_id: string; origem_tipo: string }[];
}
