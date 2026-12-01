"use client";

import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { cx } from "./cx";

export interface TabItem {
  id: string;
  label: ReactNode;
  content: ReactNode;
  disabled?: boolean;
  /** Contador/selo ao lado do rótulo (texto, não só cor). */
  badge?: ReactNode;
}

export interface TabsProps {
  /** Nome acessível da lista de abas. */
  label: string;
  items: TabItem[];
  /** Controlado: aba ativa. */
  value?: string;
  onChange?: (id: string) => void;
  /** Não controlado: aba inicial. */
  defaultValue?: string;
  /** `underline` = abas de página (V5 barra) · `segmented` = alternância compacta (V5 `.seg`). */
  variant?: "underline" | "segmented";
}

/**
 * Abas no padrão WAI-ARIA (ativação automática): ←/→ trocam, Home/End vão às pontas,
 * abas desabilitadas são puladas; só a aba ativa entra no Tab (tabindex itinerante).
 */
export function Tabs({ label, items, value, onChange, defaultValue, variant = "underline" }: TabsProps) {
  const base = useId();
  const [inner, setInner] = useState(defaultValue ?? items.find((i) => !i.disabled)?.id);
  const active = value ?? inner;
  const refs = useRef<Record<string, HTMLButtonElement | null>>({});

  const select = (id: string) => {
    if (value === undefined) setInner(id);
    onChange?.(id);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    const enabled = items.filter((i) => !i.disabled);
    const idx = enabled.findIndex((i) => i.id === active);
    let next: TabItem | undefined;
    if (e.key === "ArrowRight") next = enabled[(idx + 1) % enabled.length];
    else if (e.key === "ArrowLeft") next = enabled[(idx - 1 + enabled.length) % enabled.length];
    else if (e.key === "Home") next = enabled[0];
    else if (e.key === "End") next = enabled[enabled.length - 1];
    if (!next) return;
    e.preventDefault();
    select(next.id);
    refs.current[next.id]?.focus();
  };

  return (
    <div className={cx("px-tabs", `px-tabs--${variant}`)}>
      <div role="tablist" aria-label={label} className="px-tabs__list" onKeyDown={onKeyDown}>
        {items.map((t) => {
          const selected = t.id === active;
          return (
            <button
              key={t.id}
              ref={(el) => {
                refs.current[t.id] = el;
              }}
              type="button"
              role="tab"
              id={`${base}-tab-${t.id}`}
              aria-selected={selected}
              aria-controls={`${base}-panel-${t.id}`}
              tabIndex={selected ? 0 : -1}
              disabled={t.disabled}
              className="px-tabs__tab"
              onClick={() => select(t.id)}
            >
              {t.label}
              {t.badge !== undefined ? <span className="px-tabs__badge">{t.badge}</span> : null}
            </button>
          );
        })}
      </div>
      {items.map((t) => (
        <div
          key={t.id}
          role="tabpanel"
          id={`${base}-panel-${t.id}`}
          aria-labelledby={`${base}-tab-${t.id}`}
          hidden={t.id !== active}
          tabIndex={0}
          className="px-tabs__panel"
        >
          {t.id === active ? t.content : null}
        </div>
      ))}
    </div>
  );
}
