"use client";

// Fila de atenção (§19-B) — 1 card por INCIDENTE (já deduplicado), já
// ordenados por prioridade (severidade > recência > impacto >
// persistência, §14). Clique expande o detalhe (§19-D) inline —
// nenhum gráfico novo.
// Fase 8 / Frente C (só apresentação): cada card lê Situação → Recurso ou
// produto afetado → (detalhe) Comparação → Evidência → Confiança → Ações.
// Severidade, ordem, textos do motor e filtros chegam prontos; nada é recalculado.

import { useId, useState } from "react";
import type { IncidenteDesvio } from "@/features/producao-real/desvios/types";
import { rotuloContexto } from "@/features/producao-real/desvios/contexto";
import DetalheDesvio from "@/features/producao-real/desvios/components/DetalheDesvio";
import { SeverityIndicator, EmptyState } from "@/components/precision";
import { percentuaisDoTextoPtBR } from "@/features/producao-real/apresentacao";

const LABEL_SEVERIDADE: Record<IncidenteDesvio["severidade"], string> = {
  critico: "Crítico", atencao: "Atenção", informativo: "Informativo",
};
const SEVERIDADE_DS = { critico: "critical", atencao: "warning", informativo: "info" } as const;

export default function FilaDesvios({ incidentes }: { incidentes: IncidenteDesvio[] }) {
  const [expandidoId, setExpandidoId] = useState<string | null>(null);
  const base = useId();

  if (incidentes.length === 0) {
    return (
      <div data-campo="vazio">
        <EmptyState
          className="stx-empty"
          icon="✓"
          title="Nenhum desvio identificado no filtro atual"
          description="Tudo dentro do esperado, ou amostra insuficiente pra comparar."
        />
      </div>
    );
  }

  return (
    <ol className="pxdv-fila">
      {incidentes.map((inc, i) => {
        const expandido = expandidoId === inc.id;
        const idDetalhe = `${base}-det-${i}`;
        const idTitulo = `${base}-tit-${i}`;
        return (
          <li key={inc.id} className="pxdv-item" data-desvio-item data-sev={inc.severidade} aria-labelledby={idTitulo}>
            <div className="pxdv-item__cab">
              <div className="pxdv-item__corpo">
                <p className="pxdv-item__meta">
                  <span data-campo="sev"><SeverityIndicator severity={SEVERIDADE_DS[inc.severidade]} label={LABEL_SEVERIDADE[inc.severidade]} /></span>
                  <span className="pxdv-chip" data-campo="janela">{inc.desvioPrincipal.origemJanela === "operacional" ? "Semana atual" : "Últimos 28 dias"}</span>
                  {inc.efeitos.length > 0 && <span className="pxdv-chip" data-campo="efeitos">+{inc.efeitos.length} efeito(s) relacionado(s)</span>}
                </p>
                {/* Situação */}
                <h3 className="pxdv-item__titulo" id={idTitulo} data-campo="titulo">{percentuaisDoTextoPtBR(inc.desvioPrincipal.titulo)}</h3>
                {/* Recurso ou produto afetado */}
                <p className="pxdv-item__linha">
                  <span className="pxdv-rotulo">Recurso ou produto afetado</span>
                  <span data-campo="contexto">{rotuloContexto(inc.contexto)}</span>
                </p>
                {inc.possiveisFatores.length > 0 && (
                  <p className="pxdv-item__linha">
                    <span className="pxdv-rotulo">Possíveis fatores</span>
                    <span data-campo="fatores">{inc.possiveisFatores.map((f) => f.fator).join(", ")}</span>
                  </p>
                )}
              </div>
              <button
                type="button" className="stx-btn-secondary pxdv-item__acao"
                aria-expanded={expandido} aria-controls={expandido ? idDetalhe : undefined}
                onClick={() => setExpandidoId(expandido ? null : inc.id)}
              >
                {expandido ? "Ocultar" : "Ver evidências"}
              </button>
            </div>
            {expandido && <div id={idDetalhe}><DetalheDesvio incidente={inc} /></div>}
          </li>
        );
      })}
    </ol>
  );
}
