"use client";

// Faixa 1 — Saúde da fábrica (§5, aprovado). 4 KPIs iguais — Performance,
// Disponibilidade, Qualidade, OEE —, sem badge/cor decorativa (§13).
// Nunca um total de "Produção acabada" somando produtos diferentes — por
// isso Produção acabada nem aparece aqui (§5/§7), inclusive nesta etapa
// de composição visual: o par "Produção acabada/processada" do conceito
// aprovado somaria peças de produtos diferentes num único número, o que
// esta tela decidiu explicitamente nunca fazer — por isso não virou o
// número-hero da composição.
//
// Empty state (refinamento de escala): a grade continua de pé mesmo sem
// dados — cada formatarPercentualIndicador(null) já vira "N/A" sozinho
// (mesma função usada em todo o resto do app, nunca um "0%" fictício). Só
// uma legenda pequena abaixo avisa "Sem dados no período" — não
// escondemos a faixa inteira, senão o resto da composição fica com um
// buraco vazio no lugar dela.
//
// Precision UI (Fase 2): os 4 KPIs viram colunas do console grafite (V5
// `.vg-c`), OEE em destaque. A régua é só a apresentação do MESMO
// percentual já calculado (tom neutro, excedente = "acima da referência",
// sem teto) — nenhum limite/cor de julgamento novo. Os filhos diretos deste
// fragmento são as colunas do InstrumentConsole.

import { useRouter } from "next/navigation";
import { Button, CapacityMeter, Metric } from "@/components/precision";
import type { FactoryHealth } from "@/features/producao-real/visao-geral/types";
import { formatarPercentualBR } from "@/features/producao-real/visao-geral/components/formatoBR";

function qs(filtros: { dataInicial: string; dataFinal: string }): string {
  const p = new URLSearchParams();
  p.set("dataInicial", filtros.dataInicial);
  p.set("dataFinal", filtros.dataFinal);
  return p.toString();
}

function Regua({ pct, rotulo, escala = false }: { pct: number | null; rotulo: string; escala?: boolean }) {
  return (
    <CapacityMeter
      percent={pct} overflow="aboveReference" label={rotulo} valueText={formatarPercentualBR(pct)}
      showValue={false} showScale={escala} onConsole
    />
  );
}

export default function SaudeFabricaCards({ health, drillDown }: { health: FactoryHealth; drillDown: { dataInicial: string; dataFinal: string } }) {
  const router = useRouter();

  return (
    <>
      <div className="pxvg-kpi">
        <Metric size="hero" label="OEE" value={formatarPercentualBR(health.oeePct)} sub="sem teto em 100%">
          <Regua pct={health.oeePct} rotulo="OEE" escala />
        </Metric>
        {!health.temDados && <p className="pxvg-kpi__note">Sem dados no período.</p>}
        <Button variant="ghost" size="sm" className="pxvg-link" onClick={() => router.push(`/producao-real/indicadores?${qs(drillDown)}`)}>
          Ver produtividade <span aria-hidden="true">→</span>
        </Button>
      </div>
      <div className="pxvg-kpi">
        <Metric label="Performance" value={formatarPercentualBR(health.performancePct)}>
          <Regua pct={health.performancePct} rotulo="Performance" />
        </Metric>
      </div>
      <div className="pxvg-kpi">
        <Metric label="Disponibilidade" value={formatarPercentualBR(health.disponibilidadePct)} sub="só períodos apontados">
          <Regua pct={health.disponibilidadePct} rotulo="Disponibilidade" />
        </Metric>
      </div>
      <div className="pxvg-kpi">
        <Metric label="Qualidade" value={formatarPercentualBR(health.qualidadePct)}>
          <Regua pct={health.qualidadePct} rotulo="Qualidade" />
        </Metric>
      </div>
    </>
  );
}
