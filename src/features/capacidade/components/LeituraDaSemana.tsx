// Leitura da semana (resumo em frases) + faixa de números. Fase 5b: números em pt-BR (só pontuação) e semântica dos números explicada. Só apresentação: textos copiados LITERALMENTE da tela antiga
// (CapacidadeSemanalPage.tsx antes da Fase 5, :277-330); os valores chegam prontos (contagens já calculadas na página).
import type { ReactNode } from "react";
import { Metric, MetricGroup } from "@/components/precision";
import { fixoBR, horasBR, numeroBR } from "@/features/capacidade/apresentacao";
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
 * `verPreco` (V15): sem autorização de preço a frase não fala em lucro. A3: o plano é o MESMO do administrador (prioridade
 * do planejamento calculada no servidor); só o critério financeiro não é exibido. Padrão `true` = texto de antes.
 */
export function ResumoDaSemana({ resumo, verPreco = true }: { resumo: AlocacaoSemanal["resumo"]; verPreco?: boolean }) {
  return (
    <section className="pxcap-leitura" aria-labelledby="pxcap-leitura-t">
      <h2 id="pxcap-leitura-t" className="pxcap-eyebrow">Leitura da semana</h2>
      <ul className="pxcap-leitura__lista">
        {resumo.atendidos.length > 0 && (
          <Linha tipo="on">
            <b>{resumo.atendidos.map((r) => r.produtoNome).join(", ")}</b> {resumo.atendidos.length > 1 ? "foram priorizados" : "foi priorizado"} e saem 100% da previsão — {verPreco ? <>{resumo.atendidos.length > 1 ? "são" : "é"} quem dá mais lucro por hora de máquina usada.</> : "pela regra de prioridade do planejamento."}
          </Linha>
        )}
        {resumo.comDeficit.map((r) => (
          <Linha tipo="danger" key={r.produtoId}>
            <b>{r.produtoNome}</b> ficou faltando <b>{numeroBR(Math.ceil(r.deficit))}</b> peça{Math.ceil(r.deficit) > 1 ? "s" : ""}
            {r.gargalo ? ` — travado pela capacidade de "${r.gargalo}"` : r.semFluxo ? " — sem fluxo de produção cadastrado" : ""}.
          </Linha>
        ))}
        {resumo.operacoesComSobra.length > 0 && (
          <Linha tipo="info">
            Sobrou capacidade sem uso em{" "}
            <b>{resumo.operacoesComSobra.map((u) => `${u.operacao} (${horasBR(u.restante)})`).join(", ")}</b>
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

function Numero({ rotulo, valor, unidade, apoio, tom }: { rotulo: string; valor: string; unidade?: string; apoio: ReactNode; tom: Tom }) {
  return (
    <div data-testid="cap-numero" data-tom={tom} className="pxcap-num">
      <Metric
        label={<span data-testid="cap-numero-rotulo">{rotulo}</span>}
        value={valor}
        valueOverride={<span data-testid="cap-numero-valor">{valor}{unidade ? <small className="pxcap-num__un"> {unidade}</small> : null}</span>}
        tone={tom}
        glyph={GLIFO[tom]}
        sub={apoio}
        size="lg"
      />
    </div>
  );
}

/**
 * Faixa de números. O tom só aparece quando há o que destacar (0 fica neutro); os valores são os da tela antiga.
 * Fase 5b: a linha de apoio e a nota explicam a semântica JÁ EXISTENTE (calculations.ts / página, não alteradas):
 * - "Com déficit" = resumo.comDeficit: produto com fluxo e produto cadastrado que ficou com déficit > 0 (parcial OU nenhuma peça);
 * - "Fora da alocação" = resultados com quantidade > 0 e NENHUMA peça alocada, inclusive sem fluxo e produto excluído.
 * Logo podem se sobrepor: produto com fluxo e 0 peça alocada ("Sem capacidade") conta nos dois.
 */
export function NumerosDaSemana({ atendidos, comDeficit, foraDaAlocacao, horasOciosas }: { atendidos: number; comDeficit: number; foraDaAlocacao: number; horasOciosas: number }) {
  return (
    <div className="pxcap-numeros-wrap">
      <MetricGroup label="Resultado da alocação nesta semana" variant="bare" className="pxcap-numeros">
        <Numero rotulo="Atendidos por completo" valor={String(atendidos)} apoio="saem 100% da previsão" tom={atendidos > 0 ? "positive" : "neutral"} />
        <Numero rotulo="Com déficit" valor={String(comDeficit)} apoio="faltou peça (parte ou tudo)" tom={comDeficit > 0 ? "warning" : "neutral"} />
        <Numero rotulo="Fora da alocação" valor={String(foraDaAlocacao)} apoio="nenhuma peça alocada" tom={foraDaAlocacao > 0 ? "critical" : "neutral"} />
        <Numero rotulo="Horas ociosas" valor={fixoBR(horasOciosas, 0)} unidade="h" apoio="hora de máquina sem uso" tom="neutral" />
      </MetricGroup>
      <p className="pxcap-numeros__nota" data-testid="cap-numeros-nota">
        Podem se sobrepor: um produto com fluxo e nenhuma peça alocada conta em “Com déficit” e em “Fora da alocação”. Sem fluxo conta só em “Fora”.
      </p>
    </div>
  );
}
