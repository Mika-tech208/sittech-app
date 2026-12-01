import type { ReactNode } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown } from "lucide-react";
import { cx } from "./cx";
import { EmptyState, ErrorState, LoadingState, Skeleton } from "./Feedback";

export type SortDirection = "asc" | "desc";
export interface SortState {
  key: string;
  direction: SortDirection;
}

export interface DataTableColumn<Row> {
  key: string;
  header: ReactNode;
  /** Conteúdo da célula. Padrão: `row[key]` como texto. */
  render?: (row: Row, index: number) => ReactNode;
  /** `numeric` = alinhado à direita com algarismos tabulares. */
  align?: "left" | "right" | "center";
  numeric?: boolean;
  /** Cabeçalho vira botão de ordenação — só funciona se a tabela receber `onSortChange`. */
  sortable?: boolean;
  width?: string;
  /** Primeira coluna como cabeçalho de linha (`<th scope="row">`). */
  rowHeader?: boolean;
  /** Rodapé dessa coluna (ex.: total já calculado). */
  footer?: ReactNode;
}

export type DataTableStatus = "ready" | "loading" | "empty" | "error";

export interface DataTableProps<Row> {
  /** Legenda da tabela (lida por leitor de tela; visível se `showCaption`). */
  caption: string;
  showCaption?: boolean;
  columns: DataTableColumn<Row>[];
  rows: Row[];
  getRowKey: (row: Row, index: number) => string;
  /**
   * Ordenação CONTROLADA: a tabela só mostra o estado e avisa o clique.
   * Ela NÃO reordena `rows` — quem chama ordena (ou não) e devolve as linhas.
   */
  sort?: SortState | null;
  onSortChange?: (next: SortState) => void;
  /** Estado decidido por quem chama. `empty` também é usado quando `rows` vem vazio. */
  status?: DataTableStatus;
  emptyTitle?: ReactNode;
  emptyDescription?: ReactNode;
  errorTitle?: ReactNode;
  errorDescription?: ReactNode;
  onRetry?: () => void;
  loadingLabel?: string;
  density?: "comfortable" | "compact";
  /** Classe por linha (ex.: encerrada). Estado precisa vir também em texto na célula. */
  rowClassName?: (row: Row, index: number) => string | undefined;
  /** Estado da linha para estilo: `closed` (produção encerrada, hachurada) · `muted` · `flagged` (marca lateral âmbar). */
  rowState?: (row: Row, index: number) => "closed" | "muted" | "flagged" | undefined;
  className?: string;
}

const ariaSort = (col: string, sort?: SortState | null) =>
  sort && sort.key === col ? (sort.direction === "asc" ? "ascending" : "descending") : undefined;

/** Tabela densa (V5 `.tbl`): filetes horizontais, números à direita, estados vazio/carregando/erro. */
export function DataTable<Row>({
  caption,
  showCaption = false,
  columns,
  rows,
  getRowKey,
  sort,
  onSortChange,
  status = "ready",
  emptyTitle = "Nada para mostrar",
  emptyDescription,
  errorTitle,
  errorDescription,
  onRetry,
  loadingLabel = "Carregando…",
  density = "comfortable",
  rowClassName,
  rowState,
  className,
}: DataTableProps<Row>) {
  const effective: DataTableStatus = status === "ready" && rows.length === 0 ? "empty" : status;
  const hasFooter = columns.some((c) => c.footer !== undefined);
  const alignOf = (c: DataTableColumn<Row>) => c.align ?? (c.numeric ? "right" : "left");

  return (
    <div className={cx("px-table-wrap", className)} data-density={density}>
      <table className="px-table" aria-busy={effective === "loading" || undefined}>
        <caption className={showCaption ? "px-table__caption" : "px-sr-only"}>{caption}</caption>
        <colgroup>
          {columns.map((c) => (
            <col key={c.key} style={c.width ? { width: c.width } : undefined} />
          ))}
        </colgroup>
        <thead>
          <tr>
            {columns.map((c) => {
              const canSort = c.sortable && !!onSortChange;
              const active = sort?.key === c.key;
              const next: SortState = { key: c.key, direction: active && sort?.direction === "asc" ? "desc" : "asc" };
              return (
                <th key={c.key} scope="col" aria-sort={canSort ? ariaSort(c.key, sort) ?? "none" : undefined} className={cx(`px-al-${alignOf(c)}`)}>
                  {canSort ? (
                    <button type="button" className={cx("px-table__sort", active && "px-table__sort--active")} onClick={() => onSortChange!(next)}>
                      {c.header}
                      <span aria-hidden="true" className="px-table__sort-icon">
                        {active ? sort!.direction === "asc" ? <ArrowUp size={14} /> : <ArrowDown size={14} /> : <ArrowUpDown size={14} />}
                      </span>
                    </button>
                  ) : (
                    c.header
                  )}
                </th>
              );
            })}
          </tr>
        </thead>
        <tbody>
          {effective === "loading" ? (
            <>
              <tr>
                <td colSpan={columns.length} className="px-table__state">
                  <LoadingState label={loadingLabel} />
                </td>
              </tr>
              {[0, 1, 2].map((i) => (
                <tr key={`sk-${i}`} aria-hidden="true">
                  {columns.map((c) => (
                    <td key={c.key}>
                      <Skeleton width={c.numeric ? "60%" : "80%"} />
                    </td>
                  ))}
                </tr>
              ))}
            </>
          ) : effective === "error" ? (
            <tr>
              <td colSpan={columns.length} className="px-table__state">
                <ErrorState title={errorTitle} description={errorDescription} onRetry={onRetry} />
              </td>
            </tr>
          ) : effective === "empty" ? (
            <tr>
              <td colSpan={columns.length} className="px-table__state">
                <EmptyState title={emptyTitle} description={emptyDescription} />
              </td>
            </tr>
          ) : (
            rows.map((row, i) => {
              const state = rowState?.(row, i);
              return (
                <tr key={getRowKey(row, i)} className={cx(state && `px-row--${state}`, rowClassName?.(row, i))}>
                  {columns.map((c) => {
                    const content = c.render ? c.render(row, i) : String((row as Record<string, unknown>)[c.key] ?? "");
                    const cls = cx(`px-al-${alignOf(c)}`, c.numeric && "px-num");
                    return c.rowHeader ? (
                      <th key={c.key} scope="row" className={cls}>{content}</th>
                    ) : (
                      <td key={c.key} className={cls}>{content}</td>
                    );
                  })}
                </tr>
              );
            })
          )}
        </tbody>
        {hasFooter && effective === "ready" ? (
          <tfoot>
            <tr>
              {columns.map((c) => (
                <td key={c.key} className={cx(`px-al-${alignOf(c)}`, c.numeric && "px-num")}>{c.footer}</td>
              ))}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </div>
  );
}
