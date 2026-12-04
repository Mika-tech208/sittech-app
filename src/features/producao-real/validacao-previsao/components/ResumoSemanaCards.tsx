"use client";

// Resumo da semana (§19/§22-A) — só contagens por estado (§13). Nunca
// soma peças de produtos diferentes.
// Fase 8 / Frente C: faixa de leituras do Precision UI; tempo restante em pt-BR ("31,6 h").

import type { ResultadoValidacaoPrevisao } from "@/features/producao-real/validacao-previsao/types";
import { Metric, MetricGroup } from "@/components/precision";
import { horasPtBR } from "@/features/producao-real/apresentacao";
import ValorIndisponivel from "@/features/producao-real/ValorIndisponivel";
import { ESTADOS_VALIDACAO } from "@/features/producao-real/validacao-previsao/components/estadosVisuais";

export default function ResumoSemanaCards({ resultado }: { resultado: ResultadoValidacaoPrevisao }) {
  const horas = horasPtBR(resultado.tempoRestanteHoras);
  return (
    <section className="stx-section pxvp-resumo" aria-labelledby="pxvp-resumo-titulo">
      <h2 className="stx-panel-title" id="pxvp-resumo-titulo">Resumo da semana</h2>
      <div className="pxvp-resumo__tempo">
        <Metric
          label="Tempo restante desta semana"
          value={resultado.tempoRestanteHoras}
          valueOverride={<span data-campo="tempo-semana">{horas ?? <ValorIndisponivel motivo="tempo restante não calculado" />}</span>}
          size="lg"
        />
        <p className="stx-panel-sub">
          Falta operacional sempre calculada com a produção acabada observada (Produção Real, última etapa) — nunca com o Realizado oficial manual.
        </p>
      </div>
      <MetricGroup label="Produtos programados por estado" variant="bare" className="pxvp-resumo__faixa">
        {ESTADOS_VALIDACAO.map((l) => {
          const n = resultado.itens.filter((it) => it.estado === l.key).length;
          return (
            <div key={l.key} data-campo="estado-n" data-estado={l.key}>
              <Metric
                label={<span className={`pxvp-estado pxvp-estado--${l.tom}`}><b aria-hidden="true">{l.glifo}</b> {l.label}</span>}
                value={n}
                valueOverride={<span data-campo="n">{n.toLocaleString("pt-BR")}</span>}
                size="md"
              />
            </div>
          );
        })}
      </MetricGroup>
    </section>
  );
}
