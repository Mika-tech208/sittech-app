import type { CSSProperties, ReactNode } from "react";
import { Button, Spinner } from "./Button";
import { cx } from "./cx";

export interface SkeletonProps {
  width?: CSSProperties["width"];
  height?: CSSProperties["height"];
  /** Várias linhas de texto (a última mais curta). */
  lines?: number;
  className?: string;
}

/** Bloco de espera decorativo (aria-hidden). Anuncie o carregamento com `LoadingState`. */
export function Skeleton({ width = "100%", height = 14, lines, className }: SkeletonProps) {
  if (lines && lines > 1) {
    return (
      <span className={cx("px-skel-lines", className)} aria-hidden="true">
        {Array.from({ length: lines }, (_, i) => (
          <span key={i} className="px-skel" style={{ width: i === lines - 1 ? "60%" : width, height }} />
        ))}
      </span>
    );
  }
  return <span className={cx("px-skel", className)} style={{ width, height }} aria-hidden="true" />;
}

export interface LoadingStateProps {
  /** Termine com reticências: "Carregando os postos programados…". */
  label?: ReactNode;
  className?: string;
}

export function LoadingState({ label = "Carregando…", className }: LoadingStateProps) {
  return (
    <div className={cx("px-state", "px-state--loading", className)} role="status" aria-live="polite">
      <Spinner />
      <span>{label}</span>
    </div>
  );
}

export interface EmptyStateProps {
  title: ReactNode;
  description?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
}

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div className={cx("px-state", "px-state--empty", className)}>
      {icon ? <span className="px-state__icon" aria-hidden="true">{icon}</span> : null}
      <p className="px-state__title">{title}</p>
      {description ? <p className="px-state__desc">{description}</p> : null}
      {action ? <div className="px-state__action">{action}</div> : null}
    </div>
  );
}

export interface ErrorStateProps {
  title?: ReactNode;
  /** Diga o que fazer, não só o que deu errado. */
  description?: ReactNode;
  onRetry?: () => void;
  retryLabel?: string;
  retrying?: boolean;
  className?: string;
}

export function ErrorState({
  title = "Não foi possível carregar",
  description,
  onRetry,
  retryLabel = "Tentar novamente",
  retrying,
  className,
}: ErrorStateProps) {
  return (
    <div className={cx("px-state", "px-state--error", className)} role="alert">
      <span className="px-state__icon px-state__icon--crit" aria-hidden="true">▲</span>
      <p className="px-state__title">{title}</p>
      {description ? <p className="px-state__desc">{description}</p> : null}
      {onRetry ? (
        <div className="px-state__action">
          <Button size="sm" onClick={onRetry} loading={retrying}>{retryLabel}</Button>
        </div>
      ) : null}
    </div>
  );
}
