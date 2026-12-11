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
import { temPrecoOculto } from "@/lib/precoVenda";
import { lerPrevisoes } from "@/lib/planejamento/leituras";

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
// A3: leitura única (lib/planejamento/leituras.ts), a mesma que o servidor da Capacidade usa.
async function lerPrevisoesComPreco(filtro?: { id: string }, lerPreco = true) {
  return { previsoes: await lerPrevisoes(supabase, filtro, lerPreco) };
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
