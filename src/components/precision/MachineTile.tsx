import type { ReactNode } from "react";
import { cx } from "./cx";
import { MACHINE_STATE } from "./semantics";

export type MachineTileState = "pending" | "reported" | "idle";

export interface MachineStop {
  /** Motivo já formatado (ex.: "Manutenção"). */
  reasonText: ReactNode;
  /** Duração já formatada (ex.: "42 min"). */
  durationText?: ReactNode;
  /** Ação do banner (ex.: encerrar parada). Sem callback, o banner é só informativo. */
  onAction?: () => void;
  actionLabel?: string;
}

export interface MachineTileProps {
  /** Nome do posto (ex.: "Máquina 01"). */
  name: string;
  /**
   * Situação do apontamento no período: `pending` (pendente), `reported` (apontada),
   * `idle` (sem produção). A PARADA é independente e vem em `stop` — na V5 uma máquina
   * pode estar parada agora e já ter apontamento no período.
   */
  state: MachineTileState;
  stop?: MachineStop;
  /** Produto já formatado (apontada). */
  productText?: ReactNode;
  /** Quantidade já formatada (apontada). */
  quantityText?: ReactNode;
  unit?: ReactNode;
  /** Complemento (ex.: "2 lançamentos", motivo de sem produção). */
  detailText?: ReactNode;
  /** Chamada da ação principal no estado pendente (padrão "Tocar para apontar"). */
  actionHint?: ReactNode;
  /** Abre o apontamento/resumo. Sem callback o tile é só leitura. */
  onSelect?: () => void;
  className?: string;
}

/**
 * Tile de máquina do Apontamento (V5 `.tl`). Desvio de acessibilidade: na V5 o tile era um
 * `div role=button` com outro botão dentro (interativo aninhado). Aqui o corpo é um `<button>`
 * e o banner de parada é um botão irmão.
 */
export function MachineTile({
  name,
  state,
  stop,
  productText,
  quantityText,
  unit = "un.",
  detailText,
  actionHint = "Tocar para apontar",
  onSelect,
  className,
}: MachineTileProps) {
  const st = MACHINE_STATE[state];
  const stopped = MACHINE_STATE.stopped;
  const summary = `${name}: ${st.label}${stop ? `, ${stopped.label.toLowerCase()} agora` : ""}`;
  const body = (
    <>
      <span className="px-tile__head">
        <strong className="px-tile__name">{name}</strong>
        <span className={cx("px-tile__state", `px-tone--${st.tone}`)}>
          <b aria-hidden="true">{st.glyph}</b>
          {st.label.toUpperCase()}
        </span>
      </span>
      <span className="px-tile__detail">
        {state === "reported" ? (
          <>
            {productText ? <span className="px-tile__product">{productText}</span> : null}
            {quantityText !== undefined ? (
              <span className="px-tile__qty">
                {quantityText}
                <small> {unit}{detailText ? <> · {detailText}</> : null}</small>
              </span>
            ) : null}
          </>
        ) : state === "idle" ? (
          <span className="px-tile__product">{detailText ?? "Sem produção no período"}</span>
        ) : (
          <span className="px-tile__product px-tile__hint">{actionHint}</span>
        )}
      </span>
    </>
  );
  return (
    <div className={cx("px-tile", `px-tile--${state}`, stop && "px-tile--stopped", className)}>
      {stop ? (
        stop.onAction ? (
          <button type="button" className="px-tile__stop" onClick={stop.onAction}>
            <b aria-hidden="true">{stopped.glyph}</b>
            {stopped.label} agora
            <span className="px-tile__stop-detail">
              {stop.reasonText}
              {stop.durationText ? <> · {stop.durationText}</> : null}
            </span>
            <span className="px-sr-only">. {stop.actionLabel ?? "Encerrar parada"}</span>
          </button>
        ) : (
          <p className="px-tile__stop">
            <b aria-hidden="true">{stopped.glyph}</b>
            {stopped.label} agora
            <span className="px-tile__stop-detail">
              {stop.reasonText}
              {stop.durationText ? <> · {stop.durationText}</> : null}
            </span>
          </p>
        )
      ) : null}
      {onSelect ? (
        <button type="button" className="px-tile__body" onClick={onSelect} aria-label={summary}>
          {body}
        </button>
      ) : (
        <div className="px-tile__body">{body}</div>
      )}
    </div>
  );
}
