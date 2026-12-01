import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cx } from "./cx";

export type ButtonVariant = "primary" | "secondary" | "ghost" | "danger" | "stop";
export type ButtonSize = "sm" | "md" | "lg" | "xl";

export interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  /** primary = único CTA verde da vista · secondary = neutro · ghost = sem borda · danger = destrutivo contornado · stop = ação de parada (vermelho cheio, V5 `.bt-par`) */
  variant?: ButtonVariant;
  /** sm 30 · md 36 · lg 56 (operação) · xl 64 largura total. Em toque, todos ≥ 44 px. */
  size?: ButtonSize;
  /** Ícone decorativo antes do texto (recebe aria-hidden). */
  icon?: ReactNode;
  /** Mostra indicador e bloqueia o clique enquanto a ação roda. */
  loading?: boolean;
  /** Texto lido durante o carregamento. */
  loadingLabel?: string;
  fullWidth?: boolean;
}

export function Spinner({ className }: { className?: string }) {
  return <span className={cx("px-spin", className)} aria-hidden="true" />;
}

export function Button({
  variant = "secondary",
  size = "md",
  icon,
  loading = false,
  loadingLabel = "Processando…",
  fullWidth,
  disabled,
  className,
  children,
  type = "button",
  ...rest
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cx("px-btn", `px-btn--${variant}`, `px-btn--${size}`, fullWidth && "px-btn--full", className)}
      disabled={disabled || loading}
      aria-busy={loading || undefined}
      {...rest}
    >
      {loading ? <Spinner /> : icon ? <span className="px-btn__icon" aria-hidden="true">{icon}</span> : null}
      <span>{children}</span>
      {loading ? <span className="px-sr-only">{loadingLabel}</span> : null}
    </button>
  );
}

export interface IconButtonProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, "children"> {
  /** Nome acessível obrigatório (vira aria-label e dica nativa). */
  label: string;
  icon: ReactNode;
  /** Botão de alternância (ex.: modo privado). */
  pressed?: boolean;
  tone?: "neutral" | "danger";
  /** Variante para fundo grafite (console/barra). */
  onConsole?: boolean;
}

export function IconButton({ label, icon, pressed, tone = "neutral", onConsole, className, type = "button", title, ...rest }: IconButtonProps) {
  return (
    <button
      type={type}
      aria-label={label}
      title={title ?? label}
      aria-pressed={pressed}
      className={cx("px-ib", tone === "danger" && "px-ib--danger", onConsole && "px-ib--console", className)}
      {...rest}
    >
      <span aria-hidden="true" className="px-ib__icon">{icon}</span>
    </button>
  );
}
