"use client";

import { useId, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cx } from "./cx";

export interface PeriodOption {
  id: string;
  /** Ex.: "M3". */
  label: ReactNode;
  /** Ex.: "10:00–11:30". */
  sub?: ReactNode;
  /** Situação no tempo, decidida por quem chama. */
  time?: "past" | "current" | "future";
  disabled?: boolean;
}

export interface PeriodSelectorProps {
  label: string;
  options: PeriodOption[];
  value: string | null;
  onChange: (id: string) => void;
  /** Texto do marcador do período atual. */
  currentLabel?: string;
  className?: string;
}

/**
 * Escolha de um período/turno/dia (V5 `.seg`). Implementado com radios nativos:
 * setas trocam a opção, Tab entra/sai do grupo, leitor anuncia "1 de 6".
 */
export function PeriodSelector({ label, options, value, onChange, currentLabel = "em andamento", className }: PeriodSelectorProps) {
  const name = `px-per-${useId()}`;
  return (
    <fieldset className={cx("px-seg", className)}>
      <legend className="px-sr-only">{label}</legend>
      {options.map((o) => {
        const id = `${name}-${o.id}`;
        return (
          <label key={o.id} htmlFor={id} className={cx("px-seg__opt", o.time && `px-seg__opt--${o.time}`, o.disabled && "px-seg__opt--disabled")}>
            <input
              id={id}
              type="radio"
              name={name}
              value={o.id}
              checked={value === o.id}
              disabled={o.disabled}
              onChange={() => onChange(o.id)}
              className="px-seg__input"
            />
            <span className="px-seg__label">{o.label}</span>
            {o.sub ? <span className="px-seg__sub">{o.sub}</span> : null}
            {o.time === "current" ? <span className="px-seg__now">{currentLabel}</span> : null}
          </label>
        );
      })}
    </fieldset>
  );
}

export interface WeekSelectorProps {
  /** Semana já formatada (ex.: "Semana de 30/11 a 06/12/2026"). */
  label: ReactNode;
  onPrevious?: () => void;
  onNext?: () => void;
  previousDisabled?: boolean;
  nextDisabled?: boolean;
  previousLabel?: string;
  nextLabel?: string;
  className?: string;
}

/** Navegação de semana (V5 `.wk`): ‹ rótulo ›. Não calcula datas. */
export function WeekSelector({
  label,
  onPrevious,
  onNext,
  previousDisabled,
  nextDisabled,
  previousLabel = "Semana anterior",
  nextLabel = "Próxima semana",
  className,
}: WeekSelectorProps) {
  return (
    <div className={cx("px-week", className)} role="group" aria-label="Semana">
      <button type="button" className="px-week__btn" aria-label={previousLabel} title={previousLabel} onClick={onPrevious} disabled={previousDisabled || !onPrevious}>
        <ChevronLeft size={18} aria-hidden="true" />
      </button>
      <span className="px-week__label" aria-live="polite">{label}</span>
      <button type="button" className="px-week__btn" aria-label={nextLabel} title={nextLabel} onClick={onNext} disabled={nextDisabled || !onNext}>
        <ChevronRight size={18} aria-hidden="true" />
      </button>
    </div>
  );
}
