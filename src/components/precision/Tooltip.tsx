"use client";

import { cloneElement, isValidElement, useId, useState, type ReactElement, type ReactNode } from "react";
import { cx } from "./cx";

export interface TooltipProps {
  /** Texto complementar. Nunca coloque aqui informação que só exista na dica. */
  content: ReactNode;
  /** Um único elemento focável (botão, link). Recebe aria-describedby. */
  children: ReactElement<{ "aria-describedby"?: string }>;
  placement?: "top" | "bottom";
  /** Força aberto (catálogo/screenshot). */
  open?: boolean;
}

/**
 * Dica que abre com foco e com o ponteiro, fecha com Esc (WCAG 1.4.13) e continua
 * aberta enquanto o ponteiro está sobre ela. Grafite como na V5 (`.tip-x`).
 */
export function Tooltip({ content, children, placement = "top", open: forced }: TooltipProps) {
  const id = `px-tip-${useId()}`;
  const [open, setOpen] = useState(false);
  const visible = forced ?? open;
  const trigger = isValidElement(children)
    ? cloneElement(children, {
        "aria-describedby": [children.props["aria-describedby"], id].filter(Boolean).join(" "),
      })
    : children;
  return (
    <span
      className="px-tip-wrap"
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
      onFocus={() => setOpen(true)}
      onBlur={() => setOpen(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape" && open) {
          e.stopPropagation();
          setOpen(false);
        }
      }}
    >
      {trigger}
      <span id={id} role="tooltip" className={cx("px-tip", `px-tip--${placement}`)} data-open={visible ? "true" : "false"}>
        {content}
      </span>
    </span>
  );
}
