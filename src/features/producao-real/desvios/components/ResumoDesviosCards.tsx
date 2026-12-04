"use client";

// Resumo (§19-A) — contagem por severidade. Nenhuma fórmula aqui, só
// contagem do que já saiu do motor de detecção.
// Fase 8 / Frente C: faixa de leituras do Precision UI (glifo + texto, nunca só cor).
// A frase de abertura ("Fila automática…") passou para o subtítulo do cabeçalho da página.

import type { IncidenteDesvio } from "@/features/producao-real/desvios/types";
import { Metric, MetricGroup, SeverityIndicator } from "@/components/precision";

const FAIXAS = [
  { key: "critico", sev: "critical", label: "Crítico", tom: "critical" },
  { key: "atencao", sev: "warning", label: "Atenção", tom: "warning" },
  { key: "informativo", sev: "info", label: "Informativo", tom: "neutral" },
] as const;

export default function ResumoDesviosCards({ incidentes }: { incidentes: IncidenteDesvio[] }) {
  return (
    <section className="stx-section pxdv-resumo" aria-labelledby="pxdv-resumo-titulo">
      <h2 className="stx-panel-title" id="pxdv-resumo-titulo">Resumo</h2>
      <MetricGroup label="Desvios por severidade" variant="bare" className="pxdv-resumo__faixa">
        {FAIXAS.map((f) => {
          const n = incidentes.filter((i) => i.severidade === f.key).length;
          return (
            <div key={f.key} data-campo="resumo-sev" data-sev={f.key}>
              <Metric
                label={<SeverityIndicator severity={f.sev} label={f.label} />}
                value={n}
                valueOverride={<span data-campo="resumo-n">{n.toLocaleString("pt-BR")}</span>}
                tone={f.tom}
                size="lg"
              />
            </div>
          );
        })}
      </MetricGroup>
    </section>
  );
}
