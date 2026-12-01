import type { ReactNode } from "react";
import { cx } from "./cx";

export interface PageHeaderProps {
  title: ReactNode;
  /** Trilha de contexto (ex.: ["Planejamento industrial", "Semana"]). Só texto. */
  breadcrumb?: ReactNode[];
  subtitle?: ReactNode;
  /** Ao lado do título (ex.: WeekSelector, selo de estado). */
  extra?: ReactNode;
  /** À direita (botões). Um único CTA verde por vista. */
  actions?: ReactNode;
  className?: string;
}

/** Cabeçalho de página (V5 `.ph`): trilha, h1 largo, subtítulo e ações. */
export function PageHeader({ title, breadcrumb, subtitle, extra, actions, className }: PageHeaderProps) {
  return (
    <header className={cx("px-ph", className)}>
      <div className="px-ph__main">
        {breadcrumb && breadcrumb.length > 0 ? (
          <nav aria-label="Trilha" className="px-ph__crumbs">
            <ol>
              {breadcrumb.map((b, i) => (
                <li key={i}>{b}</li>
              ))}
            </ol>
          </nav>
        ) : null}
        <div className="px-ph__title-row">
          <h1 className="px-ph__title">{title}</h1>
          {extra}
        </div>
        {subtitle ? <p className="px-ph__sub">{subtitle}</p> : null}
      </div>
      {actions ? <div className="px-ph__actions">{actions}</div> : null}
    </header>
  );
}

export interface SectionHeaderProps {
  title: ReactNode;
  /** Nível do título (padrão h2). */
  level?: 2 | 3 | 4;
  description?: ReactNode;
  /** Contador à direita do título (ex.: "3 críticas"). */
  count?: ReactNode;
  countTone?: "neutral" | "warning" | "critical";
  action?: ReactNode;
  id?: string;
  className?: string;
}

/** Cabeçalho de placa/seção (V5 `.pl-h`). */
export function SectionHeader({ title, level = 2, description, count, countTone = "neutral", action, id, className }: SectionHeaderProps) {
  const H = `h${level}` as "h2" | "h3" | "h4";
  return (
    <div className={cx("px-sh", className)}>
      <H id={id} className="px-sh__title">{title}</H>
      {description ? <p className="px-sh__desc">{description}</p> : null}
      {count !== undefined ? <span className={cx("px-sh__count", `px-sh__count--${countTone}`)}>{count}</span> : null}
      {action ? <div className="px-sh__action">{action}</div> : null}
    </div>
  );
}

/** Placa (V5 `.pl`): superfície sem borda, separada por tom. */
export function Plate({ children, className, as: As = "section", ...rest }: { children: ReactNode; className?: string; as?: "section" | "div" | "article"; "aria-labelledby"?: string; "aria-label"?: string }) {
  return (
    <As className={cx("px-plate", className)} {...rest}>
      {children}
    </As>
  );
}
