"use client";

// Faixa 6 — Recurso mais pressionado (§11, aprovado). SOMENTE o item mais
// pressionado de recursosPressionados (Validação da Previsão) — pctUso
// NUNCA capado em 100 (>100% é demanda real acima da capacidade restante,
// não bug).
//
// Precision UI (Fase 2): placa com leitura grande + régua de carga (V5
// `.gar`). A condição "pctUso > 100" é a MESMA de antes (antes pintava o
// número de vermelho; agora também dá o glifo ▲ e o excedente hachurado).

import { useRouter } from "next/navigation";
import { Button, CapacityMeter, Metric, Plate, SectionHeader } from "@/components/precision";
import type { RecursoPressionadoResumo } from "@/features/producao-real/visao-geral/types";
import EstimativaIndisponivel from "@/features/producao-real/visao-geral/components/EstimativaIndisponivel";
import { formatarDecimalBR, formatarPercentualBR } from "@/features/producao-real/visao-geral/components/formatoBR";

export default function RecursoPressionadoCard({ recurso, indisponivel = false }: { recurso: RecursoPressionadoResumo | null; indisponivel?: boolean }) {
  const router = useRouter();

  return (
    <Plate className="pxvg-gar" aria-label="Recurso mais pressionado">
      <SectionHeader
        title="Recurso mais pressionado"
        action={<Button variant="ghost" size="sm" className="pxvg-link" onClick={() => router.push("/producao-real/validacao-previsao")}>Ver <span aria-hidden="true">→</span></Button>}
      />

      {indisponivel ? (
        <p className="pxvg-na-linha"><EstimativaIndisponivel /></p>
      ) : !recurso ? (
        <p className="pxvg-empty">Nenhum recurso pressionado calculado no momento.</p>
      ) : (
        <>
          <Metric
            size="lg"
            label={<>{recurso.maquinaNome}{recurso.gargalo ? " (gargalo)" : ""}</>}
            value={formatarPercentualBR(recurso.pctUso)}
            tone={recurso.pctUso > 100 ? "critical" : "neutral"}
            glyph={recurso.pctUso > 100 ? "▲" : undefined}
          >
            <CapacityMeter
              percent={recurso.pctUso} tone={recurso.pctUso > 100 ? "critical" : "neutral"} overflow="overload"
              label={`${recurso.maquinaNome}: uso da capacidade restante`} valueText={formatarPercentualBR(recurso.pctUso)}
              showValue={false} showScale
            />
          </Metric>
          <p className="pxvg-note">
            da capacidade restante da semana ({formatarDecimalBR(recurso.horasRestantes)}h de {formatarDecimalBR(recurso.horasNecessariasRestantes)}h necessárias)
            {recurso.pctUso > 100 && " — acima de 100% é demanda acima da capacidade, não erro de cálculo."}
          </p>
        </>
      )}
    </Plate>
  );
}
