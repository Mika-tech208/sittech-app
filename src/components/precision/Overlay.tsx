"use client";

import { useEffect, useId, useRef, type KeyboardEvent, type ReactNode, type RefObject } from "react";
import { X } from "lucide-react";
import { IconButton } from "./Button";
import { cx } from "./cx";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

interface SurfaceProps {
  open: boolean;
  onClose: () => void;
  title: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  initialFocusRef?: RefObject<HTMLElement | null>;
  closeLabel?: string;
  /** Fechar ao clicar no véu. Desligue em fluxos com dados digitados. */
  closeOnBackdrop?: boolean;
}

/**
 * Base comum de Dialog e Drawer: `<dialog>` nativo com `showModal()` (o navegador torna o
 * resto da página inerte e trata Esc). Reforços próprios, para não depender só do navegador:
 * - Tab/Shift+Tab presos dentro do painel;
 * - Esc sempre chama `onClose` (estado controlado por quem usa);
 * - foco vai para `initialFocusRef` ou para o primeiro elemento focável, e volta ao gatilho ao fechar.
 */
function ModalSurface({
  kind,
  open,
  onClose,
  title,
  description,
  children,
  footer,
  initialFocusRef,
  closeLabel = "Fechar",
  closeOnBackdrop = true,
  className,
}: SurfaceProps & { kind: "dialog" | "drawer"; className?: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = `px-dlg-t-${useId()}`;
  const descId = `px-dlg-d-${useId()}`;

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (open) {
      const previous = document.activeElement as HTMLElement | null;
      if (!el.open) {
        if (typeof el.showModal === "function") el.showModal();
        else el.setAttribute("open", "");
      }
      // prioridade: alvo pedido → 1º focável do conteúdo → do rodapé → qualquer um (o X)
      const target =
        initialFocusRef?.current ??
        el.querySelector(".px-modal__body")?.querySelector<HTMLElement>(FOCUSABLE) ??
        el.querySelector(".px-modal__footer")?.querySelector<HTMLElement>(FOCUSABLE) ??
        el.querySelector<HTMLElement>(FOCUSABLE);
      target?.focus();
      return () => {
        if (typeof el.close === "function" && el.open) el.close();
        else el.removeAttribute("open");
        previous?.focus?.();
      };
    }
  }, [open, initialFocusRef]);

  const onKeyDown = (e: KeyboardEvent<HTMLDialogElement>) => {
    if (e.key === "Escape") {
      e.preventDefault();
      e.stopPropagation();
      onClose();
      return;
    }
    if (e.key !== "Tab" || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll<HTMLElement>(FOCUSABLE));
    if (items.length === 0) return;
    const first = items[0];
    const last = items[items.length - 1];
    const active = document.activeElement;
    if (e.shiftKey && (active === first || !ref.current.contains(active))) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && (active === last || !ref.current.contains(active))) {
      e.preventDefault();
      first.focus();
    }
  };

  if (!open) return null;

  return (
    <dialog
      ref={ref}
      className={cx("px-modal", `px-modal--${kind}`, className)}
      aria-labelledby={titleId}
      aria-describedby={description ? descId : undefined}
      aria-modal="true"
      onKeyDown={onKeyDown}
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (closeOnBackdrop && e.target === e.currentTarget) onClose();
      }}
    >
      <div className="px-modal__panel">
        <header className="px-modal__header">
          <div className="px-modal__heading">
            <h2 id={titleId} className="px-modal__title">{title}</h2>
            {description ? <p id={descId} className="px-modal__desc">{description}</p> : null}
          </div>
          <IconButton label={closeLabel} icon={<X size={18} />} onClick={onClose} />
        </header>
        <div className="px-modal__body">{children}</div>
        {footer ? <footer className="px-modal__footer">{footer}</footer> : null}
      </div>
    </dialog>
  );
}

export type DialogProps = SurfaceProps & { size?: "sm" | "md" | "lg" };

/** Diálogo modal centralizado (V5 `.dl`, 600 px). */
export function Dialog({ size = "md", ...props }: DialogProps) {
  return <ModalSurface kind="dialog" className={`px-modal--${size}`} {...props} />;
}

export type DrawerProps = SurfaceProps & { side?: "right" | "left" };

/** Painel lateral modal (detalhe, filtros, formulário longo). Ocupa a tela inteira no celular. */
export function Drawer({ side = "right", ...props }: DrawerProps) {
  return <ModalSurface kind="drawer" className={`px-modal--${side}`} {...props} />;
}
