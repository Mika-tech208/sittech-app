"use client";

// Faixa 2 — Situação da semana (§6/§7, aprovado). Uma linha por produto
// (previsto, realizado observado vs. previsto, estado) — cada linha é seu
// próprio número, NUNCA somado entre produtos (mesma regra de
// SaudeFabricaCards/§5/§7): por isso não existe aqui uma linha de total
// somando previsto entre produtos diferentes, mesmo que o conceito
// aprovado mostre uma. "Realizado vs. possível" usa produção acabada
// observada (nunca o realizado oficial manual — mesma regra de
// faltaOperacional em toda a Validação da Previsão) sobre o previsto,
// sem teto em 100%.
//
// Precision UI (Fase 2): placa + DataTable (V5 `.t-sit`). A linha inteira
// continua levando à Validação da previsão (o botão do produto se estende
// sobre a linha via CSS). O percentual continua calculado AQUI, com a mesma
// expressão de antes; a régua só o apresenta (excedente = acima do previsto).

import { useRouter } from "next/navigation";
import { Badge, Button, CapacityMeter, DataTable, Plate, SectionHeader, type DataTableColumn } from "@/components/precision";
import type { Tone } from "@/components/precision";
import type { ForecastSemana, ForecastItemResumo } from "@/features/producao-real/visao-geral/types";
import type { EstadoValidacao } from "@/features/producao-real/validacao-previsao/types";
import EstimativaIndisponivel from "@/features/producao-real/visao-geral/components/EstimativaIndisponivel";
import { formatarPecas } from "@/features/producao-real/indicadores/format";
import { formatarPercentualBR } from "@/features/producao-real/visao-geral/components/formatoBR";

// Mesmo mapeamento estado → rótulo de antes; a cor virou tom + glifo do Precision UI (só aparência).
const ESTADO: Record<EstadoValidacao, { label: string; tom: Tone; glifo: string }> = {
  concluido: { label: "Concluído", tom: "positive", glifo: "✓" },
  no_ritmo: { label: "No ritmo", tom: "neutral", glifo: "—" },
  atencao: { label: "Atenção", tom: "warning", glifo: "◆" },
  inviavel_teoricamente: { label: "Inviável teoricamente", tom: "critical", glifo: "▲" },
  sem_estimativa: { label: "Sem estimativa", tom: "neutral", glifo: "·" },
  indisponivel_rotas: { label: "Indicador indisponível", tom: "neutral", glifo: "·" },
};

type Linha = { it: ForecastItemResumo; indisponivel: boolean; pct: number | null; estado: (typeof ESTADO)[EstadoValidacao] };

export default function SituacaoSemanaCard({ forecast }: { forecast: ForecastSemana }) {
  const router = useRouter();
  const abrirValidacao = () => router.push("/producao-real/validacao-previsao");

  const linhas: Linha[] = forecast.itens.map((it) => {
    const indisponivel = it.estado === "indisponivel_rotas";
    const pct = it.previsto > 0 ? (it.producaoAcabadaObservada / it.previsto) * 100 : null;
    const estado = ESTADO[it.estado];
    return { it, indisponivel, pct, estado };
  });

  const colunas: DataTableColumn<Linha>[] = [
    {
      key: "produto", header: "Produto", rowHeader: true,
      render: ({ it }) => <button type="button" className="pxvg-row-btn" onClick={abrirValidacao}>{it.produtoNome}</button>,
    },
    { key: "previsto", header: "Previsto", numeric: true, width: "96px", render: ({ it }) => formatarPecas(it.previsto) },
    {
      key: "realizado", header: "Realizado vs. previsto", width: "28%",
      render: ({ it, pct, estado }) => (
        <CapacityMeter
          percent={pct} tone={estado.tom} overflow="aboveForecast" label={`${it.produtoNome}: realizado vs. previsto`}
          valueText={formatarPercentualBR(pct)}
        />
      ),
    },
    {
      key: "estado", header: "Estado", align: "right",
      render: ({ indisponivel, estado }) =>
        indisponivel ? (
          <EstimativaIndisponivel className="pxvg-na--tabela" />
        ) : (
          <Badge tone={estado.tom} icon={estado.glifo}>{estado.label}</Badge>
        ),
    },
  ];

  return (
    <Plate className="pxvg-sit" aria-label="Situação da semana">
      <SectionHeader
        title="Situação da semana"
        action={<Button variant="ghost" size="sm" className="pxvg-link" onClick={abrirValidacao}>Ver validação da previsão →</Button>}
      />

      {!forecast.temPrevisao ? (
        <p className="pxvg-empty">Nenhuma previsão lançada para esta semana.</p>
      ) : (
        <>
          <DataTable caption="Situação da semana por produto" columns={colunas} rows={linhas} getRowKey={(l) => l.it.produtoId} density="compact" />
          {forecast.maiorDeficit && (
            <p className="pxvg-note pxvg-deficit">
              Maior déficit projetado (estimativa): {forecast.maiorDeficit.produtoNome} — <b>{formatarPecas(forecast.maiorDeficit.deficitProjetado)}</b> peças
            </p>
          )}
        </>
      )}
    </Plate>
  );
}
