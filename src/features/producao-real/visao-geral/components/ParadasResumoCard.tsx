"use client";

// Faixa 5 — Paradas (§10, aprovado). Números executivos, cada um de sua
// unidade — minutos, R$ (custo do tempo ocioso), peças (capacidade local
// perdida) — nunca somados/misturados entre si. "Impacto econômico
// estimado" é a EXCEÇÃO deliberada: soma, parada a parada, de custo do
// tempo ocioso + valor de produção não realizada (sempre ESTIMATIVA,
// nunca faturamento/receita/prejuízo real) — só entram paradas com as
// duas partes calculáveis; se ALGUMAS ficarem de fora por falta de
// contexto, o total existe mas fica marcado "(parcial)" com a contagem
// logo abaixo (nunca finge estar completo); se NENHUMA for calculável, é
// null ("N/A"). A barra de composição usa as maiores fatias do MESMO
// pareto de motivos já calculado em calcularParetoParadasPorMetrica
// (percentualDoTotal oficial, nunca recalculado aqui) — Pareto completo
// continua exclusivo da tela própria de Paradas.
//
// Precision UI (Fase 2): placa com leituras (Metric) e motivos em barras
// (V5 `.pd`/`.ca`). Valores em R$ continuam saindo de formatBRL (o modo
// privado global continua mascarando do mesmo jeito). A barra de cada
// motivo usa o percentualDoTotal oficial como largura — nada recalculado.

import { useRouter } from "next/navigation";
import { Button, FinancialMetric, Metric, Plate, SectionHeader } from "@/components/precision";
import type { DowntimeResumo } from "@/features/producao-real/visao-geral/types";
import { formatarMinutos, formatarPecas } from "@/features/producao-real/indicadores/format";
import { formatBRL } from "@/lib/format";
import AvisoPrecoOculto from "@/components/shared/AvisoPrecoOculto";

// V15 (integração 03/12): o "Impacto econômico estimado" inclui o valor de produção não realizada (derivado do preço de
// venda) => sem autorização de preço o card some (nunca "R$ 0,00"), com o aviso; mesma regra da tela Paradas da main.
// O custo do tempo ocioso vem do custo/hora (não do preço) e continua.
export default function ParadasResumoCard({ downtime, drillDown, verPreco = true }: { downtime: DowntimeResumo; drillDown: { dataInicial: string; dataFinal: string }; verPreco?: boolean }) {
  const router = useRouter();

  function verParadas() {
    const qs = new URLSearchParams();
    qs.set("dataInicial", drillDown.dataInicial);
    qs.set("dataFinal", drillDown.dataFinal);
    router.push(`/producao-real/paradas?${qs.toString()}`);
  }

  return (
    <Plate aria-label="Paradas">
      <SectionHeader title="Paradas" action={<Button variant="ghost" size="sm" className="pxvg-link" onClick={verParadas}>Ver →</Button>} />

      {!downtime.temDados ? (
        <p className="pxvg-empty">0 min parado no período.</p>
      ) : (
        <>
          <div className="pxvg-pd">
            <Metric label="Minutos parados" value={formatarMinutos(downtime.minutosParadosTotal)} />
            <Metric
              label="Capacidade local perdida"
              value={downtime.capacidadePerdidaTotal !== null ? formatarPecas(downtime.capacidadePerdidaTotal) : "N/A"} unit="pç"
            />
            <FinancialMetric
              label="Custo do tempo ocioso"
              value={downtime.custoTempoOciosoTotal !== null ? formatBRL(downtime.custoTempoOciosoTotal) : "N/A"}
            />
            {verPreco && <FinancialMetric
              label={<>Impacto econômico estimado{downtime.impactoParcial ? " (parcial)" : ""}</>}
              value={downtime.impactoEconomicoEstimadoTotal !== null ? formatBRL(downtime.impactoEconomicoEstimadoTotal) : "N/A"}
              sub={downtime.impactoParcial ? (
                <>{downtime.quantidadeSemContextoEconomico} parada{downtime.quantidadeSemContextoEconomico > 1 ? "s" : ""} sem contexto econômico</>
              ) : undefined}
            />}
            {downtime.maquinaMaisAfetada && (
              <Metric size="sm" label="Máquina mais afetada" value={downtime.maquinaMaisAfetada.maquinaNome} />
            )}
          </div>

          {!verPreco && <AvisoPrecoOculto />}

          {downtime.paretoPorMotivo.length > 0 && (
            <ul className="pxvg-causas" aria-label="Paradas por motivo">
              {downtime.paretoPorMotivo.map((f) => (
                <li key={f.motivoNome}>
                  <span>{f.motivoNome}</span>
                  <i aria-hidden="true"><b style={{ width: `${Math.min(100, Math.max(f.percentualDoTotal, 1))}%` }} /></i>
                  <span className="px-num">{f.percentualDoTotal.toFixed(0)}%</span>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Plate>
  );
}
