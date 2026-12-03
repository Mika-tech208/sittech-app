// Leitura da semana (resumo em frases) + faixa de números. Só apresentação: textos copiados LITERALMENTE da tela antiga
// (CapacidadeSemanalPage.tsx antes da Fase 5, :277-330); os valores chegam prontos (contagens já calculadas na página).
import { Metric, MetricGroup } from "@/components/precision";
import type { AlocacaoSemanal } from "@/features/capacidade/types";

function Linha({ tipo, children }: { tipo: "on" | "danger" | "info"; children: React.ReactNode }) {
  const glifo = tipo === "on" ? "✓" : tipo === "danger" ? "✕" : "ℹ";
  const rotulo = tipo === "on" ? "Atendido" : tipo === "danger" ? "Falta" : "Informação";
  return (
    <li className={`pxcap-lr pxcap-lr--${tipo}`} data-testid="cap-resumo-linha" data-tipo={tipo}>
      <span className="pxcap-lr__ic" aria-hidden="true">{glifo}</span>
      <span className="px-sr-only">{rotulo}: </span>
      <span data-testid="cap-resumo-texto">{children}</span>
    </li>
  );
}

/**
 * `verPreco` (V15): sem autorização de preço a alocação segue a ordem dos itens da previsão (prioridadeNeutra na página),
 * então a frase não fala em lucro — mesmo texto neutro da tela da main. Padrão `true` = texto de antes.
 */
export function ResumoDaSemana({ resumo, verPreco = true }: { resumo: AlocacaoSemanal["resumo"]; verPreco?: boolean }) {
  return (
    <section className="pxcap-leitura" aria-labelledby="pxcap-leitura-t">
      <h2 id="pxcap-leitura-t" className="pxcap-eyebrow">Leitura da semana</h2>
      <ul className="pxcap-leitura__lista">
        {resumo.atendidos.length > 0 && (
          <Linha tipo="on">
            <b>{resumo.atendidos.map((r) => r.produtoNome).join(", ")}</b> {resumo.atendidos.length > 1 ? "foram priorizados" : "foi priorizado"} e saem 100% da previsão — {verPreco ? <>{resumo.atendidos.length > 1 ? "são" : "é"} quem dá mais lucro por hora de máquina usada.</> : "na ordem dos itens da previsão."}
          </Linha>
        )}
        {resumo.comDeficit.map((r) => (
          <Linha tipo="danger" key={r.produtoId}>
            <b>{r.produtoNome}</b> ficou faltando <b>{Math.ceil(r.deficit)}</b> peça{Math.ceil(r.deficit) > 1 ? "s" : ""}
            {r.gargalo ? ` — travado pela capacidade de "${r.gargalo}"` : r.semFluxo ? " — sem fluxo de produção cadastrado" : ""}.
          </Linha>
        ))}
        {resumo.operacoesComSobra.length > 0 && (
          <Linha tipo="info">
            Sobrou capacidade sem uso em{" "}
            <b>{resumo.operacoesComSobra.map((u) => `${u.operacao} (${u.restante.toFixed(1)}h)`).join(", ")}</b>
            {" "}— se tiver outro produto que passe por aí, vale lançar mais previsto pra aproveitar essa hora de máquina em vez de deixar parada.
          </Linha>
        )}
        {resumo.comDeficit.length === 0 && resumo.operacoesComSobra.length === 0 && (
          <Linha tipo="on">Capacidade batendo certinho com a previsão dessa semana, sem sobra nem falta relevante.</Linha>
        )}
      </ul>
    </section>
  );
}

type Tom = "neutral" | "positive" | "warning" | "critical";
const GLIFO: Record<Tom, string | undefined> = { neutral: undefined, positive: "✓", warning: "◆", critical: "▲" };

function Numero({ rotulo, valor, tom, size = "md" }: { rotulo: string; valor: string; tom: Tom; size?: "md" | "lg" }) {
  return (
    <div data-testid="cap-numero" data-tom={tom}>
      <Metric
        label={<span data-testid="cap-numero-rotulo">{rotulo}</span>}
        value={valor}
        valueOverride={<span data-testid="cap-numero-valor">{valor}</span>}
        tone={tom}
        glyph={GLIFO[tom]}
        size={size}
      />
    </div>
  );
}

/** Faixa de números. O tom só aparece quando há o que destacar (0 fica neutro); os valores são os da tela antiga. */
export function NumerosDaSemana({ atendidos, comDeficit, foraDaAlocacao, horasOciosas }: { atendidos: number; comDeficit: number; foraDaAlocacao: number; horasOciosas: number }) {
  return (
    <MetricGroup label="Resultado da alocação nesta semana" className="pxcap-numeros">
      <Numero rotulo="Atendidos por completo" valor={String(atendidos)} tom={atendidos > 0 ? "positive" : "neutral"} size="lg" />
      <Numero rotulo="Com déficit" valor={String(comDeficit)} tom={comDeficit > 0 ? "warning" : "neutral"} size="lg" />
      <Numero rotulo="Fora da alocação" valor={String(foraDaAlocacao)} tom={foraDaAlocacao > 0 ? "critical" : "neutral"} size="lg" />
      <Numero rotulo="Horas ociosas" valor={`${horasOciosas.toFixed(0)}h`} tom="neutral" size="lg" />
    </MetricGroup>
  );
}
