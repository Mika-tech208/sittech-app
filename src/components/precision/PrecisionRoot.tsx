import type { ElementType, ReactNode } from "react";
import "./tokens.css";
import "./precision.css";
import { cx } from "./cx";
import type { PrecisionDensity, PrecisionTheme } from "./tokens";

export interface PrecisionRootProps {
  children: ReactNode;
  /** Tema já decidido por quem chama (a preferência do usuário continua onde está hoje). */
  theme?: PrecisionTheme;
  density?: PrecisionDensity;
  /** Elemento raiz (padrão `div`). */
  as?: ElementType;
  className?: string;
  /** Classe extra (ex.: a de `next/font` com `--font-archivo`). */
  fontClassName?: string;
}

/**
 * Liga o Precision UI numa sub-árvore: `data-ui="precision"` ativa tokens e estilos
 * (tudo em `tokens.css`/`precision.css` está escopado nesse atributo, nada vaza).
 */
export function PrecisionRoot({ children, theme = "light", density = "comfortable", as: As = "div", className, fontClassName }: PrecisionRootProps) {
  return (
    <As data-ui="precision" data-theme={theme} data-density={density} className={cx("px-root", fontClassName, className)}>
      {children}
    </As>
  );
}
