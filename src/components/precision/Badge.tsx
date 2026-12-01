import type { ReactNode } from "react";
import { cx } from "./cx";
import type { Tone } from "./semantics";

export interface BadgeProps {
  /** Texto obrigatório: o tom nunca carrega significado sozinho. */
  children: ReactNode;
  tone?: Tone;
  /** Glifo/ícone decorativo antes do texto. */
  icon?: ReactNode;
  /** `outline` = selo (V5 `.selo`, ex.: "ESCALA CONFIRMADA"). */
  variant?: "soft" | "outline";
  className?: string;
}

/** Etiqueta curta de estado/categoria (V5 `.chip`). Neutra por padrão: sem arco-íris. */
export function Badge({ children, tone = "neutral", icon, variant = "soft", className }: BadgeProps) {
  return (
    <span className={cx("px-badge", `px-badge--${tone}`, variant === "outline" && "px-badge--outline", className)}>
      {icon ? <span className="px-badge__icon" aria-hidden="true">{icon}</span> : null}
      {children}
    </span>
  );
}
