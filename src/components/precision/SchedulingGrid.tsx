import type { ReactNode } from "react";
import { cx } from "./cx";

export interface SchedulingColumn {
  id: string;
  /** Ex.: "M3". */
  label: ReactNode;
  /** Ex.: "10:00–11:30". */
  sub?: ReactNode;
  /** Situação no tempo, decidida por quem chama. */
  time: "past" | "current" | "future";
  /** `false` = plano estimado, ainda não liberado para o chão (hachura âmbar + texto). */
  released?: boolean;
}

export interface SchedulingRow {
  id: string;
  /** Ex.: "Pessoa 01". */
  label: ReactNode;
}

export type SchedulingCell =
  | { kind: "assigned"; primary: ReactNode; secondary?: ReactNode; tags?: ReactNode; interactive?: boolean; actionLabel?: string }
  | { kind: "absent"; text?: ReactNode }
  | { kind: "unassigned"; text: ReactNode; interactive?: boolean; actionLabel?: string }
  | { kind: "empty" };

export interface SchedulingGridProps {
  caption: string;
  /** Título da 1ª coluna (ex.: "Funcionário"). */
  rowHeader: ReactNode;
  rowHeaderSub?: ReactNode;
  rows: SchedulingRow[];
  columns: SchedulingColumn[];
  /** Conteúdo de cada célula, já decidido por quem chama. */
  getCell: (rowId: string, columnId: string) => SchedulingCell;
  /** Clique numa célula marcada `interactive`. Sem callback, nada é clicável. */
  onCellSelect?: (rowId: string, columnId: string) => void;
  currentLabel?: string;
  notReleasedLabel?: string;
  maxHeight?: string;
  className?: string;
}

/**
 * Grade pessoa × período (V5 Escala): cabeçalho e 1ª coluna fixos; passado esmaecido,
 * atual com fundo verde-lavado e marca no topo, futuro clicável, "não liberado" hachurado.
 * Cada situação tem também texto (não só cor).
 */
export function SchedulingGrid({
  caption,
  rowHeader,
  rowHeaderSub,
  rows,
  columns,
  getCell,
  onCellSelect,
  currentLabel = "em andamento",
  notReleasedLabel = "ESTIMADO — NÃO LIBERADO",
  maxHeight = "620px",
  className,
}: SchedulingGridProps) {
  return (
    <div className={cx("px-grid-wrap", className)} style={{ maxHeight }} tabIndex={0} role="region" aria-label={caption}>
      <table className="px-grid">
        <caption className="px-sr-only">{caption}</caption>
        <thead>
          <tr>
            <th scope="col" className="px-grid__stk">
              {rowHeader}
              {rowHeaderSub ? <span className="px-grid__sub">{rowHeaderSub}</span> : null}
            </th>
            {columns.map((c) => (
              <th key={c.id} scope="col" className={cx(`px-grid__col--${c.time}`, c.released === false && "px-grid__col--nl")}>
                <span className="px-grid__per">{c.label}</span>
                {c.sub ? <span className="px-grid__per-sub">{c.sub}</span> : null}
                {c.time === "current" ? <span className="px-grid__now">{currentLabel}</span> : null}
                {c.released === false ? <span className="px-grid__nl">{notReleasedLabel}</span> : null}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <th scope="row" className="px-grid__stk">{r.label}</th>
              {columns.map((c) => {
                const cell = getCell(r.id, c.id);
                const interactive = !!onCellSelect && (cell.kind === "assigned" || cell.kind === "unassigned") && !!cell.interactive;
                const content =
                  cell.kind === "assigned" ? (
                    <>
                      <span className="px-grid__m">{cell.primary}</span>
                      {cell.secondary ? <span className="px-grid__p">{cell.secondary}</span> : null}
                      {cell.tags ? <span className="px-grid__tags">{cell.tags}</span> : null}
                    </>
                  ) : cell.kind === "absent" ? (
                    <span className="px-grid__aus">{cell.text ?? "— ausente / fora da equipe"}</span>
                  ) : cell.kind === "unassigned" ? (
                    <span className="px-grid__sp">{cell.text}</span>
                  ) : null;
                const cls = cx("px-grid__cell", `px-grid__cell--${c.time}`, c.released === false && "px-grid__cell--nl");
                return (
                  <td key={c.id} className={cls}>
                    {interactive ? (
                      <button
                        type="button"
                        className="px-grid__btn"
                        onClick={() => onCellSelect!(r.id, c.id)}
                        aria-label={"actionLabel" in cell && cell.actionLabel ? cell.actionLabel : undefined}
                      >
                        {content}
                      </button>
                    ) : (
                      content
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
