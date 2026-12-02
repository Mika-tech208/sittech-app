import type { ReactNode } from "react";
import { cx } from "./cx";
import { NOT_AVAILABLE, type Tone } from "./semantics";

/** Formatação neutra de apresentação (pt-BR, sem arredondar além do que o Intl já mostra). */
const defaultNumber = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 20 });

export type MetricValue = string | number | null | undefined;

/** Resolve o texto do valor. `null`/`undefined` = indisponível (N/A), NUNCA "0". */
export function formatMetricValue(value: MetricValue, format?: (n: number) => string): string | null {
  if (value === null || value === undefined) return null;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return null;
    return format ? format(value) : defaultNumber.format(value);
  }
  return value;
}

export interface MetricProps {
  label: ReactNode;
  /** Texto já formatado, ou número + `format`. `null` = indisponível. */
  value: MetricValue;
  format?: (n: number) => string;
  /** Unidade após o número (ex.: "pç", "h", "%"). */
  unit?: ReactNode;
  /** Linha de apoio abaixo (ex.: "de 215.101 previstas"). */
  sub?: ReactNode;
  /** Motivo exibido quando o valor é indisponível. */
  unavailableReason?: ReactNode;
  /** Tom já decidido por quem chama. */
  tone?: Tone;
  /** Glifo de estado ao lado do valor (ex.: "▲"). Acompanha o tom para não depender de cor. */
  glyph?: ReactNode;
  size?: "sm" | "md" | "lg" | "hero";
  /** Conteúdo abaixo do valor (ex.: CapacityMeter). */
  children?: ReactNode;
  className?: string;
  /** Uso interno do FinancialMetric. */
  valueClassName?: string;
  valueOverride?: ReactNode;
  valueLabel?: string;
}

/** Leitura numérica (V5 `.rd`): rótulo, numeral largo, unidade e apoio. */
export function Metric({
  label,
  value,
  format,
  unit,
  sub,
  unavailableReason,
  tone = "neutral",
  glyph,
  size = "md",
  children,
  className,
  valueClassName,
  valueOverride,
  valueLabel,
}: MetricProps) {
  const text = formatMetricValue(value, format);
  const unavailable = text === null && valueOverride === undefined;
  return (
    <div className={cx("px-metric", `px-metric--${size}`, `px-tone--${tone}`, unavailable && "px-metric--na", className)}>
      <p className="px-metric__label">{label}</p>
      <p className={cx("px-metric__value", valueClassName)}>
        {valueLabel ? <span className="px-sr-only">{valueLabel}</span> : null}
        {unavailable ? (
          <span className="px-metric__na" title="Indicador indisponível">{NOT_AVAILABLE}</span>
        ) : (
          <>
            {glyph ? <span className="px-metric__glyph" aria-hidden="true">{glyph}</span> : null}
            {valueOverride ?? text}
            {unit ? <small className="px-metric__unit"> {unit}</small> : null}
          </>
        )}
      </p>
      {unavailable && unavailableReason ? <p className="px-metric__reason">{unavailableReason}</p> : null}
      {children}
      {sub ? <p className="px-metric__sub">{sub}</p> : null}
    </div>
  );
}

export interface MetricGroupProps {
  children: ReactNode;
  /** Rótulo do grupo para leitor de tela. */
  label?: string;
  /** `plate` = faixa de resumo (V5 `.smr`) · `bare` = sem fundo. */
  variant?: "plate" | "bare";
  className?: string;
}

/** Faixa de leituras separadas por filete vertical; quebra em grade no tablet/celular. */
export function MetricGroup({ children, label, variant = "plate", className }: MetricGroupProps) {
  return (
    <div role="group" aria-label={label} className={cx("px-metric-group", `px-metric-group--${variant}`, className)}>
      {children}
    </div>
  );
}

export interface FinancialMetricProps extends Omit<MetricProps, "valueOverride" | "valueClassName" | "valueLabel"> {
  /** Modo privado: o valor NÃO vai para o DOM (nem para leitor de tela); mostra máscara. */
  private?: boolean;
  /** Texto da máscara visível. */
  maskText?: string;
}

/**
 * Valor em dinheiro. Desvio da V5: lá o modo privado era `filter: blur()`, que deixa o número
 * no DOM e o leitor de tela o lê. Aqui o valor é substituído por máscara.
 */
/**
 * O símbolo da moeda usa a largura NORMAL da Archivo (decisão de 02/12/2026): na largura expandida o "$" lembra
 * um "s". Os números mantêm a largura expandida. Só muda a apresentação do texto já formatado.
 */
function comSimboloNormal(texto: string) {
  const m = /^(-?)(R\$)(\s?)([\s\S]*)$/.exec(texto);
  if (!m) return texto;
  return (<>{m[1]}<span className="px-money__symbol">{m[2]}</span>{m[3]}{m[4]}</>);
}

export function FinancialMetric({ private: isPrivate = false, maskText = "R$ ••••••", value, ...rest }: FinancialMetricProps) {
  if (isPrivate) {
    return (
      <Metric
        {...rest}
        value="masked"
        unavailableReason={undefined}
        valueOverride={<span className="px-money-mask" aria-hidden="true">{comSimboloNormal(maskText)}</span>}
        valueLabel="Valor oculto (modo privado)"
        valueClassName="px-money px-money--private"
        sub={rest.sub}
      />
    );
  }
  const texto = formatMetricValue(value, rest.format);
  return <Metric {...rest} value={value} valueClassName="px-money" valueOverride={texto === null ? undefined : comSimboloNormal(texto)} />;
}
