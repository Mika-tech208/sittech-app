"use client";

// Recursos pressionados (§19/§22-D) e Evidências da semana (§22-E) —
// produto fora da previsão (§15) e sem produção (§16), sempre separados,
// nunca somados a peças de produtos previstos.
// Fase 8 / Frente C (só apresentação): títulos de seção, horas e percentuais em pt-BR,
// indisponível como "—" + motivo (a mensagem oficial de rotas alternativas continua).

import type { ResultadoValidacaoPrevisao } from "@/features/producao-real/validacao-previsao/types";
import IndicadorIndisponivel from "@/features/produto-canonico/components/IndicadorIndisponivel";
import { formatarMinutos, formatarPecas } from "@/features/producao-real/indicadores/format";
import { EmptyState } from "@/components/precision";
import ValorIndisponivel from "@/features/producao-real/ValorIndisponivel";
import { horasPtBR, percentualPtBR } from "@/features/producao-real/apresentacao";

const LABEL_MOTIVO: Record<string, string> = {
  sem_programacao: "Sem programação", falta_material: "Falta de material",
  falta_operador: "Falta de operador", manutencao_programada: "Manutenção programada", outro: "Outro",
};

function Vazio({ texto }: { texto: string }) {
  return <div data-campo="vazio"><EmptyState className="stx-empty" title={texto} /></div>;
}

export default function RecursosEEvidencias({ resultado }: { resultado: ResultadoValidacaoPrevisao }) {
  return (
    <div className="pxvp-recursos">
      <section className="stx-section" aria-labelledby="pxvp-rec-titulo">
        <h2 className="stx-panel-title" id="pxvp-rec-titulo">Recursos mais pressionados</h2>
        <p className="stx-panel-sub">Horas restantes por máquina até o fim da semana útil — nunca &quot;total de peças da fábrica&quot; somando produtos diferentes.</p>
        {resultado.recursosPressionadosIndisponivel ? (
          <div className="pxvp-recursos__na">
            <p className="pxvp-recursos__na-valor"><ValorIndisponivel motivo="rotas alternativas" /></p>
            <IndicadorIndisponivel />
          </div>
        ) : resultado.recursosPressionados.length === 0 ? (
          <Vazio texto="Nenhuma máquina com demanda restante calculada." />
        ) : (
          <div className="stx-ind-tabela-wrap" style={{ marginTop: 8 }} role="table" aria-label="Recursos mais pressionados">
            <div className="stx-ind-tabela-header" role="row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr" }}>
              <span role="columnheader">Máquina</span><span role="columnheader">Necessário</span><span role="columnheader">Disponível</span><span role="columnheader">% de uso</span>
            </div>
            {/* Fase 9 (F2): desempate final estável só na EXIBIÇÃO (mesmo critério principal; empate → nome → id). Cópia: não muta mais a prop. */}
            {[...resultado.recursosPressionados].sort((a, b) => b.pctUso - a.pctUso || a.maquinaNome.localeCompare(b.maquinaNome, "pt-BR") || a.maquinaId.localeCompare(b.maquinaId)).map((r) => (
              <div key={r.maquinaId} className="stx-ind-tabela-linha" role="row" style={{ gridTemplateColumns: "2fr 1fr 1fr 1fr", cursor: "default" }}>
                <span role="cell" style={{ fontFamily: "inherit", color: r.gargalo ? "var(--danger)" : undefined }}>{r.maquinaNome}{r.gargalo ? " (gargalo)" : ""}</span>
                <span role="cell">{horasPtBR(r.horasNecessariasRestantes) ?? <ValorIndisponivel motivo="sem cálculo" />}</span>
                <span role="cell">{horasPtBR(r.horasRestantes) ?? <ValorIndisponivel motivo="sem cálculo" />}</span>
                <span role="cell">{percentualPtBR(r.pctUso) ?? <ValorIndisponivel motivo="sem horas disponíveis" />}</span>
              </div>
            ))}
          </div>
        )}
      </section>

      <section className="stx-section" aria-labelledby="pxvp-fora-titulo">
        <h2 className="stx-panel-title" id="pxvp-fora-titulo">Produção não programada</h2>
        <p className="stx-panel-sub">
          Produto fora da previsão utilizou recurso compartilhado durante a semana — evidência do que já aconteceu, nunca desconta da capacidade futura (o tempo já passou) e nunca vira item previsto.
        </p>
        {resultado.produtosForaDaPrevisao.length === 0 ? (
          <Vazio texto="Nenhuma produção fora da previsão observada." />
        ) : (
          <ul className="pxvp-evid">
            {resultado.produtosForaDaPrevisao.map((p, i) => (
              <li key={i} data-campo="linha">
                {p.produtoNome} em {p.maquinaNome}: {formatarMinutos(p.minutosObservados)} em {p.periodos} período(s), {formatarPecas(p.quantidadeObservada)} peças.
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="stx-section" aria-labelledby="pxvp-sem-titulo">
        <h2 className="stx-panel-title" id="pxvp-sem-titulo">Sem produção (registros explícitos)</h2>
        <p className="stx-panel-sub">Nunca inventa minutos/custo — só contagem de registros explícitos. &quot;Sem programação&quot; não é tratado automaticamente como perda evitável.</p>
        {resultado.evidenciasSemProducao.length === 0 ? (
          <Vazio texto="Nenhum registro de sem produção nesta semana." />
        ) : (
          <ul className="pxvp-evid">
            {resultado.evidenciasSemProducao.map((e, i) => (
              <li key={i} data-campo="linha">{e.maquinaNome} — {LABEL_MOTIVO[e.motivo] || e.motivo}: {e.quantidadeRegistros} registro(s)</li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
