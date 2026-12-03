"use client";

// Camada mínima de acesso ao Supabase para Previsão Semanal (previsoes,
// previsao_itens, previsao_item_maquinas, previsao_maquinas_indisponiveis)
// — únicos dados autorizados nesta etapa, além de cadastros-base,
// funcionários, máquinas e produtos já migrados. O frontend continua
// recebendo Previsao/PrevisaoItem no formato atual (`itens`/
// `itensRealizados` como dois arrays, `maquinasPorEtapa` agrupado por
// etapa) — a conversão banco <-> frontend (tipo discriminando
// previsto/realizado, linhas de junção) acontece só aqui. Nenhuma fórmula
// de capacidade/viabilidade (features/capacidade/calculations.ts,
// selectors.ts) foi tocada — continuam recebendo os mesmos tipos de
// sempre.
//
// Escrita via RPC (upsert_previsao_semana, migration 7): salvar uma
// semana inteira (upsert de previsoes + sincronizar itens previstos e/ou
// realizados + sincronizar máquinas indisponíveis) acontece numa única
// transação no Postgres — qualquer erro no meio desfaz tudo. Antes disso
// eram várias chamadas REST sequenciais sem transação entre elas (mesma
// classe de risco já corrigida pro roteiro de produtos). O contrato com o
// frontend não muda: cada uma das três partes só é tocada se o campo
// correspondente veio em `campos` (null no parâmetro da RPC = não mexe),
// e dentro de uma parte tocada o comportamento continua sendo apagar tudo
// daquele tipo e recriar do zero (UUIDs novos a cada save).

import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "@/services/supabase-client";
import type { Previsao, PrevisaoItem } from "@/types/domain";
import { dispararProcessamentoEscala } from "@/lib/escala/disparar";
import { useMaquinasIndisponiveisAgora } from "@/hooks/useMaquinasIndisponiveisAgora";
import { aplicarIndisponibilidadeEfetiva } from "@/features/capacidade/indisponibilidadeEfetiva";
import { aplicarEncerramentosAosItens, lerEncerramentos } from "@/features/previsao/encerramento";
import { comPreco, lerPrecosItensPrevisao, temPrecoOculto } from "@/lib/precoVenda";

type TipoItem = "previsto" | "realizado";

interface PrevisaoItemRow {
  id: string;
  tipo: TipoItem;
  produto_id: string;
  produto_nome: string;
  quantidade: number;
  quantidade_adicional: number | null;
  adicional_atualizado_em: string | null;
  registrado_em: string | null;
  registrado_por_nome: string | null;
  previsao_item_maquinas: { etapa_id: string; maquina_id: string }[] | null;
  previsao_item_adicional_etapa: { etapa_id: string; quantidade: number }[] | null;
}

interface PrevisaoRow {
  id: string;
  semana_inicio: string;
  previsao_itens: PrevisaoItemRow[] | null;
  previsao_encerramentos: { produto_id: string; quantidade_original: number; adicional_original: number; encerrado_em: string; motivo: string | null; reaberto_em: string | null }[] | null;
  previsao_maquinas_indisponiveis: { maquina_id: string }[] | null;
  previsao_dias_produtivos: { dia: string; ativo: boolean }[] | null;
  previsao_equipe_semana: { funcionario_id: string; produtivo: boolean; operacao_id: string | null }[] | null;
}

// V15: o preço do item NÃO vem nesta leitura (a coluna será revogada do papel
// do navegador); vem de previsao_itens_preco_venda via lerPrecosItensPrevisao.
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
    // PRODUTO ENCERRADO NA SEMANA: o banco mantém quantidade 0 (o motor nunca programa); aqui os itens ganham a meta original para a tela (encerramento.ts)
    itens: aplicarEncerramentosAosItens(linhas.filter((i) => i.tipo === "previsto").map((i) => linhaParaItem(i, precos)), lerEncerramentos(p.previsao_encerramentos)),
    itensRealizados: linhas.filter((i) => i.tipo === "realizado").map((i) => linhaParaItem(i, precos)),
    maquinasIndisponiveis: (p.previsao_maquinas_indisponiveis || []).map((m) => m.maquina_id),
    // sem nenhuma linha = semana sem snapshot (undefined), diferente de
    // "snapshot com zero dias ativos" (linhas existem, todas ativo=false).
    diasProdutivos: (p.previsao_dias_produtivos || []).length > 0
      ? (p.previsao_dias_produtivos || []).filter((d) => d.ativo).map((d) => d.dia).sort()
      : undefined,
    equipeSemana: (p.previsao_equipe_semana || []).length > 0
      ? (p.previsao_equipe_semana || []).map((m) => ({ funcionarioId: m.funcionario_id, produtivo: m.produtivo, operacaoId: m.operacao_id }))
      : undefined,
  };
}

// Formato aceito pela RPC upsert_previsao_semana pra cada item — mesmos
// dados de sempre (produto_id só o id que já veio no item, escolhido no
// <select> a partir de `produtos` já migrado, nunca resolvido/recalculado
// aqui; produto_nome/valor_unitario como snapshot, nunca relidos de
// `produtos`), só reempacotados pro formato que a function espera.
function itemParaPayloadRPC(it: PrevisaoItem) {
  return {
    id: it.id, // só o servidor usa, pra preservar o carimbo de realizados já lançados
    produto_id: it.produtoId,
    produto_nome: it.produtoNome,
    valor_unitario: it.valorUnitario,
    quantidade: it.quantidade,
    // só manda o adicional quando o chamador o define; sem o campo o servidor PRESERVA o que já existe
    ...(it.quantidadeAdicional !== undefined ? { quantidade_adicional: it.quantidadeAdicional } : {}),
    // por etapa (WIP): idem — só quando definido; ausente = o servidor preserva
    ...(it.adicionalPorEtapa !== undefined ? { adicional_etapas: it.adicionalPorEtapa } : {}),
    maquinas_por_etapa: it.maquinasPorEtapa || {},
  };
}

// Lê previsões (sem preço) + o preço dos itens delas pela view de preço.
// `lerPreco: false` (Início sem painel financeiro, 03/12): não pede o preço ao
// banco — os itens saem com precoOculto, e a gravação continua recusada.
async function lerPrevisoesComPreco(filtro?: { id: string }, lerPreco = true) {
  const base = supabase.from("previsoes").select(PREVISAO_SELECT);
  const { data, error } = filtro ? await base.eq("id", filtro.id) : await base.order("semana_inicio");
  if (error || !data) return { previsoes: null };
  const linhas = data as unknown as PrevisaoRow[];
  const precos = lerPreco ? await lerPrecosItensPrevisao(supabase, linhas.map((p) => p.id)) : new Map<string, number>();
  return { previsoes: linhas.map((p) => linhaParaPrevisao(p, precos)) };
}

export function usePrevisoes(pronto: boolean, opcoes?: { lerPreco?: boolean }) {
  const lerPreco = opcoes?.lerPreco ?? true;
  const [previsoes, setPrevisoes] = useState<Previsao[]>([]);
  const [loading, setLoading] = useState(true);
  const [erro, setErro] = useState<string | null>(null);

  useEffect(() => {
    if (!pronto) return;
    let montado = true;
    (async () => {
      const { previsoes: lidas } = await lerPrevisoesComPreco(undefined, lerPreco);
      if (!montado) return;
      if (!lidas) {
        setErro("Não foi possível carregar as previsões.");
        setLoading(false);
        return;
      }
      setPrevisoes(lidas);
      setLoading(false);
    })();
    return () => { montado = false; };
  }, [pronto, lerPreco]);

  // Mesma assinatura do upsertSemana que já existia nas páginas — só troca
  // o destino (Supabase em vez do blob). `campos` só grava as partes que
  // vieram (itens / itensRealizados / maquinasIndisponiveis); as demais
  // ficam como já estavam no banco — por isso `null` (não o array) pra RPC
  // nos campos que não vieram em `campos`, que é o sinal de "não mexe"
  // dentro da function (ver migration 7).
  const upsertSemana = useCallback(async (semanaInicio: string, campos: Partial<Previsao>): Promise<boolean> => {
    // V15: item com preço oculto (quem salva não pode ver o preço) nunca é enviado — gravaria 0 por cima do preço real.
    if (temPrecoOculto(campos)) {
      setErro("Sem permissão para ver o preço de venda: a previsão não foi salva para não alterar os preços gravados.");
      return false;
    }
    const { data: previsaoId, error: rpcErro } = await supabase.rpc("upsert_previsao_semana", {
      p_semana_inicio: semanaInicio,
      p_itens_previsto: campos.itens !== undefined ? campos.itens.map(itemParaPayloadRPC) : null,
      p_itens_realizado: campos.itensRealizados !== undefined ? campos.itensRealizados.map(itemParaPayloadRPC) : null,
      p_maquinas_indisponiveis: campos.maquinasIndisponiveis !== undefined ? campos.maquinasIndisponiveis : null,
      p_dias_produtivos: campos.diasProdutivos !== undefined ? campos.diasProdutivos : null,
      p_equipe_semana: campos.equipeSemana !== undefined
        ? campos.equipeSemana.map((m) => ({ funcionario_id: m.funcionarioId, produtivo: m.produtivo, operacao_id: m.operacaoId }))
        : null,
    });
    if (rpcErro || !previsaoId) {
      setErro("Não foi possível salvar a previsão dessa semana.");
      return false;
    }
    // Escala de Produção: a mudança já foi salva (os triggers registraram o
    // evento no outbox); pede ao servidor que recalcule os períodos futuros.
    // Best-effort — nunca afeta o resultado do save.
    void dispararProcessamentoEscala();

    const { previsoes: recarregadas } = await lerPrevisoesComPreco({ id: String(previsaoId) }, lerPreco);
    const atualizada = recarregadas?.[0];
    if (!atualizada) {
      setErro("Previsão salva, mas não foi possível recarregar os dados atualizados.");
      return true;
    }
    setPrevisoes((prev) => {
      const idx = prev.findIndex((p) => p.semanaInicio === semanaInicio);
      if (idx === -1) return [...prev, atualizada];
      return prev.map((p, i) => (i === idx ? atualizada : p));
    });
    return true;
  }, [lerPreco]);

  // ENCERRAR PRODUTO NA SEMANA (RPC previsao_produto_encerrar): guarda a meta original e zera a demanda restante no banco; depois recarrega a semana.
  const encerrarProduto = useCallback(async (semanaInicio: string, produtoId: string, motivo: string | null): Promise<boolean> => {
    const prev = await supabase.from("previsoes").select("id").eq("semana_inicio", semanaInicio).maybeSingle();
    if (prev.error || !prev.data) { setErro("Não foi possível encontrar a previsão dessa semana."); return false; }
    const { error: rpcErro } = await supabase.rpc("previsao_produto_encerrar", { p_previsao_id: prev.data.id, p_produto_id: produtoId, p_motivo: motivo });
    if (rpcErro) { setErro(rpcErro.message.includes("PREVISAO_PRODUTO_JA_ENCERRADO") ? "Este produto já está encerrado nesta semana." : "Não foi possível encerrar o produto nesta semana."); return false; }
    void dispararProcessamentoEscala();
    const { previsoes: recarregadas } = await lerPrevisoesComPreco({ id: prev.data.id }, lerPreco);
    const atualizada = recarregadas?.[0];
    if (!atualizada) { setErro("Produto encerrado, mas não foi possível recarregar os dados atualizados."); return true; }
    setPrevisoes((p) => p.map((x) => (x.semanaInicio === semanaInicio ? atualizada : x)));
    return true;
  }, [lerPreco]);

  // Paradas de máquina (e bloqueios manuais da Escala) abertas agora: mesma verdade da Escala. O estado bruto `previsoes` segue só com o que está gravado.
  const indisponiveis = useMaquinasIndisponiveisAgora(pronto);
  const previsoesEfetivas = useMemo(
    () => aplicarIndisponibilidadeEfetiva(previsoes, indisponiveis.ids, indisponiveis.hoje),
    [previsoes, indisponiveis.ids, indisponiveis.hoje]
  );

  return { previsoes: previsoesEfetivas, loading, erro, upsertSemana, encerrarProduto, maquinasEmParada: indisponiveis.emParada };
}

export type PrevisoesHook = ReturnType<typeof usePrevisoes>;
