"use client";

// Máquina/Operação/Produto num único componente com seletor — mesmo
// padrão de ParetoParadasSeletor, reaproveitando os agrupamentos de
// calculations.ts (fórmula sempre vem de calcularResumoParadas).

import { useState } from "react";
import {
  agruparParadasPorMaquina, agruparParadasPorOperacao, agruparParadasPorProduto,
  type GrupoParadas, type ParadaComContexto,
} from "@/features/producao-real/paradas/calculations";
import type { ApontamentoIndicador } from "@/features/producao-real/indicadores/calculations";
import { formatarBRLIndicador, formatarMinutos, formatarPecas, formatarPercentualIndicador } from "@/features/producao-real/indicadores/format";

type Dimensao = "maquina" | "operacao" | "produto";

const DIMENSOES: { key: Dimensao; label: string }[] = [
  { key: "maquina", label: "Máquina" },
  { key: "operacao", label: "Operação" },
  { key: "produto", label: "Produto" },
];

const TEMPLATE_COLUNAS = "1.6fr 1fr 1fr 1fr 1fr 1fr";

function Linha({ grupo }: { grupo: GrupoParadas }) {
  return (
    <div className="stx-ind-tabela-linha" role="row" style={{ gridTemplateColumns: TEMPLATE_COLUNAS, cursor: "default" }}>
      <span role="rowheader" style={{ fontFamily: "inherit" }}>{grupo.rotulo || "(sem valor)"}</span>
      <span role="cell">{formatarMinutos(grupo.resumo.minutosParadosTotal)}</span>
      <span role="cell">{grupo.resumo.quantidadeParadas}</span>
      <span role="cell">{formatarBRLIndicador(grupo.resumo.custoTempoOciosoTotal)}</span>
      <span role="cell">{formatarPecas(grupo.resumo.capacidadePerdidaTotal)}</span>
      <span role="cell">{formatarPercentualIndicador(grupo.resumo.pctTempoApontadoPerdido)}</span>
    </div>
  );
}

export default function AnaliseParadasPorRecurso({ paradas, apontamentos }: { paradas: ParadaComContexto[]; apontamentos: ApontamentoIndicador[] }) {
  const [dimensao, setDimensao] = useState<Dimensao>("maquina");

  const gruposCalculados =
    dimensao === "maquina" ? agruparParadasPorMaquina(paradas, apontamentos)
    : dimensao === "operacao" ? agruparParadasPorOperacao(paradas, apontamentos)
    : agruparParadasPorProduto(paradas, apontamentos);
  // Fase 9 (F2): desempate final estável só na EXIBIÇÃO (mesmo critério principal; empate → nome → id).
  const grupos = [...gruposCalculados].sort(
    (a, b) => b.resumo.minutosParadosTotal - a.resumo.minutosParadosTotal || a.rotulo.localeCompare(b.rotulo, "pt-BR") || a.chave.localeCompare(b.chave)
  );

  return (
    <div>
      <div className="stx-ind-tabs" role="group" aria-label="Agrupar paradas por" style={{ margin: "0 0 14px 0" }}>
        {DIMENSOES.map((d) => (
          <button key={d.key} type="button" className={`stx-ind-tab ${dimensao === d.key ? "active" : ""}`} aria-pressed={dimensao === d.key} onClick={() => setDimensao(d.key)}>
            {d.label}
          </button>
        ))}
      </div>
      {grupos.length === 0 ? (
        <div className="stx-empty">Nenhuma parada no período/filtro.</div>
      ) : (
        <div className="stx-ind-tabela-wrap" role="table" aria-label={`Paradas por ${DIMENSOES.find((d) => d.key === dimensao)?.label.toLowerCase()}`}>
          <div className="stx-ind-tabela-header" role="row" style={{ gridTemplateColumns: TEMPLATE_COLUNAS }}>
            <span role="columnheader">{DIMENSOES.find((d) => d.key === dimensao)?.label}</span>
            <span role="columnheader">Minutos</span>
            <span role="columnheader">Qtd.</span>
            <span role="columnheader">Custo ocioso</span>
            <span role="columnheader">Cap. perdida</span>
            <span role="columnheader">% tempo perdido</span>
          </div>
          {grupos.map((g) => (
            <Linha key={g.chave} grupo={g} />
          ))}
        </div>
      )}
    </div>
  );
}
