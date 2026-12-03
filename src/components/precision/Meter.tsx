import type { ReactNode } from "react";
import { cx } from "./cx";
import { NOT_AVAILABLE, OVERFLOW, PRODUCTION_STATE, type OverflowMeaning, type ProductionState, type Tone } from "./semantics";

/** Apresentação neutra de percentual em pt-BR (1 casa, como a V5). Telas podem passar `valueText`. */
export const formatPercentDisplay = (n: number) =>
  `${n.toLocaleString("pt-BR", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}%`;

/** Quantos pontos acima de 100 cabem na zona de excedente antes de mostrar "›". Só geometria. */
const HEADROOM_POINTS = 25;

export interface CapacityMeterProps {
  /** Percentual já calculado por quem chama. `null` = indisponível (N/A, nunca 0). Pode passar de 100. */
  percent: number | null;
  /** Tom da parte 0–100, decidido por quem chama. */
  tone?: Tone;
  /**
   * O que significa passar de 100% AQUI: `overload` (capacidade acima de 100%, vermelho hachurado),
   * `aboveForecast` (produção acima do previsto, verde), `aboveReference` (performance acima da referência, grafite).
   */
  overflow?: OverflowMeaning;
  /** Nome do que está sendo medido, para leitor de tela. */
  label: string;
  /** Texto do valor já formatado (padrão: `formatPercentDisplay`). */
  valueText?: string;
  /** Mostra o número ao lado da régua. */
  showValue?: boolean;
  /** Mostra a marca "100%" abaixo. */
  showScale?: boolean;
  /** Dentro do console grafite. */
  onConsole?: boolean;
  className?: string;
}

/**
 * Régua com marca de 100% (assinatura da V5). Trilho 0–100 em 80% da largura; os 20% restantes
 * mostram o excedente (até +25 pontos; além disso, "›"). O número exibido nunca é cortado.
 */
export function CapacityMeter({
  percent,
  tone = "neutral",
  overflow = "aboveReference",
  label,
  valueText,
  showValue = true,
  showScale = false,
  onConsole = false,
  className,
}: CapacityMeterProps) {
  if (percent === null || !Number.isFinite(percent)) {
    return (
      <span className={cx("px-meter", "px-meter--na", onConsole && "px-meter--console", className)} role="img" aria-label={`${label}: indicador indisponível`}>
        <span className="px-meter__bar" aria-hidden="true">
          <span className="px-meter__track" />
        </span>
        {showValue ? <span className="px-meter__value px-meter__value--na" aria-hidden="true">{NOT_AVAILABLE}</span> : null}
      </span>
    );
  }
  const base = Math.max(0, Math.min(percent, 100));
  const extra = Math.max(0, percent - 100);
  const extraWidth = (Math.min(extra, HEADROOM_POINTS) / HEADROOM_POINTS) * 100;
  const text = valueText ?? formatPercentDisplay(percent);
  const meaning = extra > 0 ? OVERFLOW[overflow] : null;
  return (
    <span
      className={cx("px-meter", `px-tone--${tone}`, `px-meter--${overflow}`, extra > 0 && "px-meter--over", onConsole && "px-meter--console", className)}
      role="img"
      aria-label={`${label}: ${text} de 100%${meaning ? `, ${meaning.label}` : ""}`}
    >
      <span className="px-meter__bar" aria-hidden="true">
        <span className="px-meter__track">
          <span className="px-meter__fill" style={{ width: `${base}%` }} />
        </span>
        <span className="px-meter__headroom">
          {extra > 0 ? <span className="px-meter__extra" style={{ width: `${extraWidth}%` }} /> : null}
          {extra > HEADROOM_POINTS ? <span className="px-meter__more">›</span> : null}
        </span>
      </span>
      {showValue ? (
        <span className="px-meter__value" aria-hidden="true">
          {meaning ? <b className="px-meter__glyph">{meaning.glyph}</b> : null}
          {text}
        </span>
      ) : null}
      {showScale ? <span className="px-meter__scale" aria-hidden="true">100%</span> : null}
    </span>
  );
}

export interface ProductionProgressProps {
  /** Nome do item (ex.: "Produto A"). */
  label: ReactNode;
  /** Percentual já calculado. `null` = sem estimativa (N/A). */
  percent: number | null;
  percentText?: string;
  /** Quantidade produzida já formatada (ex.: "78.953"). */
  producedText?: ReactNode;
  /** Previsto já formatado (ex.: "108.000"). */
  targetText?: ReactNode;
  unit?: ReactNode;
  /** Estado decidido por quem chama: em produção, pausada ou encerrada. */
  state?: ProductionState;
  tone?: Tone;
  /** Observação curta (ex.: motivo do N/A). */
  note?: ReactNode;
  className?: string;
}

/** Andamento de um item: régua (excedente = produção acima do previsto) + quantidades + estado. */
export function ProductionProgress({
  label,
  percent,
  percentText,
  producedText,
  targetText,
  unit = "pç",
  state = "running",
  tone = "neutral",
  note,
  className,
}: ProductionProgressProps) {
  const st = PRODUCTION_STATE[state];
  const name = typeof label === "string" ? label : "Andamento";
  return (
    <div className={cx("px-progress", `px-progress--${state}`, className)}>
      <div className="px-progress__head">
        <span className="px-progress__label">{label}</span>
        {state !== "running" ? (
          <span className={cx("px-badge", `px-badge--${st.tone}`)}>
            <span aria-hidden="true">{st.glyph}</span>
            {st.label}
          </span>
        ) : null}
      </div>
      <CapacityMeter percent={percent} tone={tone} overflow="aboveForecast" label={name} valueText={percentText} />
      {producedText !== undefined || targetText !== undefined ? (
        <p className="px-progress__qty">
          <b>{producedText ?? NOT_AVAILABLE}</b> de {targetText ?? NOT_AVAILABLE} {unit}
        </p>
      ) : null}
      {note ? <p className="px-progress__note">{note}</p> : null}
    </div>
  );
}
