import type { CSSProperties, ReactNode } from "react";
import { cx } from "./cx";

export interface FlowStep {
  id: string;
  /** Operação (ex.: "Rosquear"). */
  label: ReactNode;
  /** Recursos (ex.: "Máquina 03, Máquina 04"). */
  resource?: ReactNode;
  /** Valores por coluna já formatados (ex.: metas por período). */
  values?: ReactNode[];
  /** Etapa comum a mais de uma rota (marcada com contorno e texto). */
  shared?: boolean;
  /** Etapa atual/destacada. */
  current?: boolean;
}

export interface ProcessFlowProps {
  steps: FlowStep[];
  /** Cabeçalhos das colunas de `values` (ex.: ["M1","M2"]). */
  valueHeaders?: ReactNode[];
  /** Nome acessível da lista. */
  label?: string;
  /** Texto do marcador de etapa compartilhada. */
  sharedLabel?: string;
  className?: string;
}

/** Roteiro numerado (V5 `.rt/.et`): círculo com número, traço vertical entre etapas. */
export function ProcessFlow({ steps, valueHeaders, label = "Etapas do processo", sharedLabel = "comum às rotas", className }: ProcessFlowProps) {
  const cols = valueHeaders?.length ?? Math.max(0, ...steps.map((s) => s.values?.length ?? 0));
  return (
    <div className={cx("px-flow", className)} style={{ "--px-flow-cols": cols } as CSSProperties}>
      {valueHeaders && valueHeaders.length > 0 ? (
        <div className="px-flow__head" aria-hidden="true">
          <span />
          <span>Operação</span>
          <span>Recurso</span>
          {valueHeaders.map((h, i) => (
            <span key={i} className="px-num">{h}</span>
          ))}
        </div>
      ) : null}
      <ol className="px-flow__list" aria-label={label}>
        {steps.map((s, i) => (
          <li key={s.id} className={cx("px-flow__step", s.shared && "px-flow__step--shared", s.current && "px-flow__step--current")}>
            <span className="px-flow__n" aria-hidden="true">{i + 1}</span>
            <span className="px-flow__op">
              {s.label}
              {s.shared ? <span className="px-flow__tag">{sharedLabel}</span> : null}
              {s.current ? <span className="px-sr-only"> (etapa atual)</span> : null}
            </span>
            <span className="px-flow__res">{s.resource}</span>
            {s.values?.map((v, k) => (
              <span key={k} className="px-flow__val px-num">
                {valueHeaders?.[k] ? <span className="px-sr-only">{valueHeaders[k]}: </span> : null}
                {v}
              </span>
            ))}
          </li>
        ))}
      </ol>
    </div>
  );
}

export interface Route {
  id: string;
  /** Ex.: "ROTA 1 — Convencional". */
  name: ReactNode;
  description?: ReactNode;
  /** Observação (ex.: saída, participação). */
  note?: ReactNode;
  steps: FlowStep[];
  /** Destaca a rota (ex.: rota de maior resultado — decidido por quem chama). */
  highlighted?: boolean;
}

export interface RouteFlowProps {
  /** Etapas comuns ANTES da bifurcação (aparecem uma vez, marcadas como compartilhadas). */
  sharedBefore?: FlowStep[];
  routes: Route[];
  /** Etapas comuns DEPOIS da junção. */
  sharedAfter?: FlowStep[];
  valueHeaders?: ReactNode[];
  className?: string;
}

/**
 * Produto com rotas alternativas: etapas comuns uma vez só (marcadas "comum às rotas"),
 * e cada rota com o próprio roteiro. Não calcula nada: recebe as rotas prontas.
 */
export function RouteFlow({ sharedBefore, routes, sharedAfter, valueHeaders, className }: RouteFlowProps) {
  const mark = (steps?: FlowStep[]) => steps?.map((s) => ({ ...s, shared: true }));
  return (
    <div className={cx("px-routes", className)}>
      {sharedBefore && sharedBefore.length > 0 ? (
        <div className="px-routes__shared">
          <p className="px-routes__label">Etapas comuns (antes das rotas)</p>
          <ProcessFlow steps={mark(sharedBefore)!} valueHeaders={valueHeaders} label="Etapas comuns antes das rotas" />
        </div>
      ) : null}
      <ul className="px-routes__list" aria-label={`${routes.length} rotas alternativas`}>
        {routes.map((r) => (
          <li key={r.id} className={cx("px-route", r.highlighted && "px-route--highlight")}>
            <div className="px-route__head">
              <p className="px-route__name">{r.name}</p>
              {r.description ? <p className="px-route__desc">{r.description}</p> : null}
              {r.note ? <p className="px-route__note">{r.note}</p> : null}
            </div>
            <ProcessFlow steps={r.steps} valueHeaders={valueHeaders} label={typeof r.name === "string" ? `Etapas de ${r.name}` : "Etapas da rota"} />
          </li>
        ))}
      </ul>
      {sharedAfter && sharedAfter.length > 0 ? (
        <div className="px-routes__shared">
          <p className="px-routes__label">Etapas comuns (depois das rotas)</p>
          <ProcessFlow steps={mark(sharedAfter)!} valueHeaders={valueHeaders} label="Etapas comuns depois das rotas" />
        </div>
      ) : null}
    </div>
  );
}
