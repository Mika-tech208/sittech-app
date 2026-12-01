import type { ReactNode } from "react";
import { cx } from "./cx";

export type AlertTone = "info" | "success" | "warning" | "critical";

const GLYPH: Record<AlertTone, string> = { info: "●", success: "✓", warning: "◆", critical: "▲" };
const PREFIX: Record<AlertTone, string> = { info: "Informação", success: "Concluído", warning: "Atenção", critical: "Crítico" };

export interface AlertProps {
  tone?: AlertTone;
  title?: ReactNode;
  children?: ReactNode;
  /** Ação à direita (ex.: <Button size="sm">Processar agora</Button>). */
  action?: ReactNode;
  /**
   * `assertive` anuncia na hora (role="alert") — use só quando a mensagem surgir após ação
   * do usuário e exigir atenção. Padrão: `polite` (role="status"); `off` = estático.
   */
  live?: "off" | "polite" | "assertive";
  className?: string;
}

/** Faixa de mensagem (V5 `.al`). Glifo + prefixo lido por leitor de tela + texto. */
export function Alert({ tone = "info", title, children, action, live = "polite", className }: AlertProps) {
  const role = live === "assertive" ? "alert" : live === "polite" ? "status" : undefined;
  return (
    <div className={cx("px-alert", `px-alert--${tone}`, className)} role={role}>
      <span className="px-alert__glyph" aria-hidden="true">{GLYPH[tone]}</span>
      <div className="px-alert__body">
        <span className="px-sr-only">{PREFIX[tone]}: </span>
        {title ? <strong className="px-alert__title">{title}</strong> : null}
        {children ? <div className="px-alert__text">{children}</div> : null}
      </div>
      {action ? <div className="px-alert__action">{action}</div> : null}
    </div>
  );
}
