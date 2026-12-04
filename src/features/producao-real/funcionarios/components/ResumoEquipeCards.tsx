"use client";

// Resumo da equipe (§17-A) — só contagens do que já saiu do motor de
// análise. Nenhuma fórmula aqui.

import { Metric, MetricGroup } from "@/components/precision";
import type { ResultadoAnaliseFuncionarios } from "@/features/producao-real/funcionarios/types";

export default function ResumoEquipeCards({ resultado }: { resultado: ResultadoAnaliseFuncionarios }) {
  const funcionariosComDadosSuficientes = new Set(
    resultado.analises.filter((a) => a.amostraFuncionario.suficiente).map((a) => a.funcionarioId)
  ).size;
  const contextosAnalisados = new Set(resultado.analises.map((a) => `${a.contexto.produtoId}::${a.contexto.operacaoId}::${a.contexto.maquinaId}`)).size;

  return (
    <div className="stx-section">
      <p className="stx-panel-title">Resumo da equipe</p>
      <p className="stx-panel-sub">
        Sempre por contexto (produto + operação + máquina) — nunca uma nota geral da pessoa. Semana atual até agora, comparada ao mesmo trecho da semana anterior.
      </p>
      {/* Fase 8 / Frente A: mesmas contagens, na leitura `Metric` do design system (FP10); "Atenção" em âmbar como em Desvios e Validação (FP3). */}
      <MetricGroup variant="bare" label="Resumo da equipe" className="pxan-func-resumo">
        <Metric label="Funcionários com dados suficientes" value={funcionariosComDadosSuficientes} />
        <Metric label="Contextos analisados" value={contextosAnalisados} />
        <Metric label={<span className="stx-performance-badge atencao">Atenção</span>} value={resultado.atencao.length} />
        <Metric label={<span className="stx-performance-badge atingido">Destaque</span>} value={resultado.destaques.length} />
      </MetricGroup>
    </div>
  );
}
