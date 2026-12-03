"use client";

import { useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import { cx } from "./cx";

interface FieldFrameProps {
  id: string;
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  hideLabel?: boolean;
  className?: string;
  children: ReactNode;
}

function FieldFrame({ id, label, hint, error, hideLabel, className, children }: FieldFrameProps) {
  return (
    <div className={cx("px-field", error ? "px-field--error" : undefined, className)}>
      <label htmlFor={id} className={cx("px-field__label", hideLabel && "px-sr-only")}>{label}</label>
      {children}
      {error ? (
        <small id={`${id}-err`} className="px-field__error"><span aria-hidden="true">▲ </span>{error}</small>
      ) : hint ? (
        <small id={`${id}-hint`} className="px-field__hint">{hint}</small>
      ) : null}
    </div>
  );
}

const describedBy = (id: string, hint?: ReactNode, error?: ReactNode, extra?: string) =>
  [error ? `${id}-err` : hint ? `${id}-hint` : null, extra].filter(Boolean).join(" ") || undefined;

export interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "size"> {
  label: ReactNode;
  hint?: ReactNode;
  /** Mensagem de erro (já decidida por quem chama). Liga aria-invalid. */
  error?: ReactNode;
  hideLabel?: boolean;
  /** md = 38 px · xl = 64 px com numeral grande (lançamento em tablet, V5 `.in-xl`). */
  size?: "md" | "xl";
  /** Texto fixo ao fim do campo (ex.: "un.", "%"). */
  suffix?: ReactNode;
}

export function Input({ label, hint, error, hideLabel, size = "md", suffix, id: idProp, className, "aria-describedby": ariaDesc, ...rest }: InputProps) {
  const auto = useId();
  const id = idProp ?? `px-in-${auto}`;
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} hideLabel={hideLabel} className={className}>
      <span className={cx("px-input-wrap", suffix ? "px-input-wrap--suffix" : undefined)}>
        <input
          id={id}
          className={cx("px-input", size === "xl" && "px-input--xl")}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error, ariaDesc)}
          {...rest}
        />
        {suffix ? <span className="px-input__suffix" aria-hidden="true">{suffix}</span> : null}
      </span>
    </FieldFrame>
  );
}

export interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, "size"> {
  label: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  hideLabel?: boolean;
  options?: SelectOption[];
  /** Primeira opção vazia (ex.: "Selecione…"). */
  placeholder?: string;
}

/** `<select>` nativo estilizado (melhor para teclado, leitor de tela e tablet). */
export function Select({ label, hint, error, hideLabel, options, placeholder, id: idProp, className, children, "aria-describedby": ariaDesc, ...rest }: SelectProps) {
  const auto = useId();
  const id = idProp ?? `px-sel-${auto}`;
  return (
    <FieldFrame id={id} label={label} hint={hint} error={error} hideLabel={hideLabel} className={className}>
      <span className="px-select-wrap">
        <select
          id={id}
          className="px-select"
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy(id, hint, error, ariaDesc)}
          {...rest}
        >
          {placeholder !== undefined ? <option value="">{placeholder}</option> : null}
          {options?.map((o) => (
            <option key={o.value} value={o.value} disabled={o.disabled}>{o.label}</option>
          ))}
          {children}
        </select>
        <span className="px-select__chevron" aria-hidden="true" />
      </span>
    </FieldFrame>
  );
}

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  description?: ReactNode;
  /** Estado misto (ex.: "selecionar todos" parcial). */
  indeterminate?: boolean;
}

/** Checkbox nativo: Espaço alterna; rótulo e caixa formam um único alvo (≥ 44 px em toque). */
export function Checkbox({ label, description, indeterminate = false, id: idProp, className, ...rest }: CheckboxProps) {
  const auto = useId();
  const id = idProp ?? `px-cb-${auto}`;
  const ref = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (ref.current) ref.current.indeterminate = indeterminate;
  }, [indeterminate]);
  return (
    <label htmlFor={id} className={cx("px-check", rest.disabled && "px-check--disabled", className)}>
      <input
        ref={ref}
        id={id}
        type="checkbox"
        className="px-check__box"
        aria-checked={indeterminate ? "mixed" : undefined}
        aria-describedby={description ? `${id}-d` : undefined}
        {...rest}
      />
      <span className="px-check__text">
        <span>{label}</span>
        {description ? <small id={`${id}-d`} className="px-check__desc">{description}</small> : null}
      </span>
    </label>
  );
}

export interface RadioProps extends Omit<InputHTMLAttributes<HTMLInputElement>, "type"> {
  label: ReactNode;
  description?: ReactNode;
}

/** Radio nativo. Use dentro de `RadioGroup` (mesmo `name` → setas navegam no navegador). */
export function Radio({ label, description, id: idProp, className, ...rest }: RadioProps) {
  const auto = useId();
  const id = idProp ?? `px-rd-${auto}`;
  return (
    <label htmlFor={id} className={cx("px-check", "px-check--radio", rest.disabled && "px-check--disabled", className)}>
      <input id={id} type="radio" className="px-check__box" aria-describedby={description ? `${id}-d` : undefined} {...rest} />
      <span className="px-check__text">
        <span>{label}</span>
        {description ? <small id={`${id}-d`} className="px-check__desc">{description}</small> : null}
      </span>
    </label>
  );
}

export interface RadioGroupProps {
  legend: ReactNode;
  name: string;
  options: Array<{ value: string; label: ReactNode; description?: ReactNode; disabled?: boolean }>;
  value: string | null;
  onChange: (value: string) => void;
  error?: ReactNode;
  orientation?: "vertical" | "horizontal";
  disabled?: boolean;
}

export function RadioGroup({ legend, name, options, value, onChange, error, orientation = "vertical", disabled }: RadioGroupProps) {
  const auto = useId();
  const errId = `px-rg-${auto}-err`;
  return (
    <fieldset
      className={cx("px-radio-group", orientation === "horizontal" && "px-radio-group--h")}
      aria-describedby={error ? errId : undefined}
      aria-invalid={error ? true : undefined}
      disabled={disabled}
    >
      <legend className="px-field__label">{legend}</legend>
      <div className="px-radio-group__items">
        {options.map((o) => (
          <Radio
            key={o.value}
            name={name}
            value={o.value}
            label={o.label}
            description={o.description}
            disabled={o.disabled}
            checked={value === o.value}
            onChange={() => onChange(o.value)}
          />
        ))}
      </div>
      {error ? <small id={errId} className="px-field__error"><span aria-hidden="true">▲ </span>{error}</small> : null}
    </fieldset>
  );
}
