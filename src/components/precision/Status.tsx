import type { ReactNode } from "react";
import { cx } from "./cx";
import { OPERATIONAL, SEVERITY, type OperationalKind, type Severity } from "./semantics";

export interface OperationalStatusProps {
  /** Estado já decidido por quem chama (máquina, produção ou indicador indisponível). */
  kind: OperationalKind;
  /** Troca o texto padrão (ex.: "APONTADO"). O glifo continua. */
  label?: ReactNode;
  /** Complemento (ex.: "Manutenção · 42 min"). */
  detail?: ReactNode;
  /** `text` = glifo + texto colorido (V5 `.est`) · `badge` = etiqueta com fundo. */
  variant?: "text" | "badge";
  className?: string;
}

/** Estado operacional com glifo próprio + texto (nunca só cor). */
export function OperationalStatus({ kind, label, detail, variant = "text", className }: OperationalStatusProps) {
  const s = OPERATIONAL[kind];
  return (
    <span className={cx("px-status", `px-status--${variant}`, `px-tone--${s.tone}`, `px-status--${kind}`, className)}>
      <b className="px-status__glyph" aria-hidden="true">{s.glyph}</b>
      <span>{label ?? s.label}</span>
      {detail ? <span className="px-status__detail">{detail}</span> : null}
    </span>
  );
}

export interface SeverityIndicatorProps {
  severity: Severity;
  /** Troca o texto (ex.: "3 críticas"). */
  label?: ReactNode;
  className?: string;
}

/** Severidade (V5 `.sev`): ▲ Crítico · ◆ Atenção · ● Informativo, em caixa alta. */
export function SeverityIndicator({ severity, label, className }: SeverityIndicatorProps) {
  const s = SEVERITY[severity];
  return (
    <span className={cx("px-sev", `px-tone--${s.tone}`, className)}>
      <b aria-hidden="true">{s.glyph}</b>
      <span>{label ?? s.label}</span>
    </span>
  );
}
