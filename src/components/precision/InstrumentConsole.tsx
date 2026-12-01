import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

export interface InstrumentConsoleProps {
  /** Nome da região (ex.: "Indicadores da semana"). */
  label: string;
  children: ReactNode;
  /**
   * Larguras das colunas (CSS grid). Padrão: colunas iguais que quebram sozinhas. Aplicadas só a partir de 1024 px;
   * abaixo disso as colunas empilham.
   * Ex.: "minmax(230px,1.1fr) repeat(3,minmax(150px,.8fr)) minmax(320px,1.9fr)".
   */
  columns?: string;
  className?: string;
}

/**
 * Console grafite da V5: só onde há "estado ao vivo" (Visão geral, Apontamento).
 * Redefine os tokens de texto internamente, então `Metric`, `CapacityMeter` e
 * `SeverityIndicator` funcionam dentro dele sem variante própria.
 * Filhos diretos viram colunas separadas por filete.
 */
export function InstrumentConsole({ label, children, columns, className }: InstrumentConsoleProps) {
  return (
    <section
      aria-label={label}
      className={cx("px-console", className)}
      style={columns ? ({ "--px-console-cols": columns } as CSSProperties) : undefined}
      data-columns={columns ? "custom" : "auto"}
    >
      {children}
    </section>
  );
}
