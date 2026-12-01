/**
 * Vocabulário visual da semântica industrial.
 *
 * IMPORTANTE: aqui só existe o mapeamento ESTADO → APARÊNCIA (rótulo, glifo, tom).
 * Nenhum limite, cálculo ou decisão: quem decide que algo é "crítico", "pausado" ou
 * "sobrecarga" é a tela/motor que chama o componente, passando o estado por prop.
 *
 * Cada estado tem texto + glifo próprios: nunca depender só de cor.
 */

/** Tom visual genérico. */
export type Tone = "neutral" | "positive" | "warning" | "critical";

/** Severidade de ocorrência/atenção (V5 `.sev`). */
export type Severity = "critical" | "warning" | "info";

export const SEVERITY: Record<Severity, { label: string; glyph: string; tone: Tone }> = {
  critical: { label: "Crítico", glyph: "▲", tone: "critical" },
  warning: { label: "Atenção", glyph: "◆", tone: "warning" },
  info: { label: "Informativo", glyph: "●", tone: "neutral" },
};

/**
 * O que significa passar de 100% numa régua (V5 `regua(…, { sem })`). São três coisas DIFERENTES:
 * - `overload`: demanda acima da capacidade (sobrecarga) — vermelho hachurado;
 * - `aboveForecast`: produção acima do previsto — verde contínuo;
 * - `aboveReference`: performance acima da referência, sem teto — grafite contínuo.
 */
export type OverflowMeaning = "overload" | "aboveForecast" | "aboveReference";

export const OVERFLOW: Record<OverflowMeaning, { label: string; glyph: string }> = {
  overload: { label: "capacidade acima de 100%", glyph: "▲" },
  aboveForecast: { label: "produção acima do previsto", glyph: "✓" },
  aboveReference: { label: "acima da referência", glyph: "↑" },
};

/** Estado de produção de um item/produto. */
export type ProductionState = "running" | "paused" | "closed";

export const PRODUCTION_STATE: Record<ProductionState, { label: string; glyph: string; tone: Tone }> = {
  running: { label: "Em produção", glyph: "▸", tone: "neutral" },
  paused: { label: "Produção pausada", glyph: "Ⅱ", tone: "warning" },
  closed: { label: "Produção encerrada", glyph: "■", tone: "neutral" },
};

/** Estado de máquina/posto no período (V5 Apontamento). */
export type MachineState = "stopped" | "idle" | "reported" | "pending";

export const MACHINE_STATE: Record<MachineState, { label: string; glyph: string; tone: Tone }> = {
  stopped: { label: "Máquina parada", glyph: "■", tone: "critical" },
  idle: { label: "Sem produção", glyph: "—", tone: "neutral" },
  reported: { label: "Apontada", glyph: "✓", tone: "positive" },
  pending: { label: "Pendente", glyph: "◐", tone: "warning" },
};

/** Todos os estados operacionais que o `OperationalStatus` sabe apresentar. */
export type OperationalKind =
  | `machine-${MachineState}`
  | `production-${ProductionState}`
  | "indicator-unavailable";

export const OPERATIONAL: Record<OperationalKind, { label: string; glyph: string; tone: Tone }> = {
  "machine-stopped": MACHINE_STATE.stopped,
  "machine-idle": MACHINE_STATE.idle,
  "machine-reported": MACHINE_STATE.reported,
  "machine-pending": MACHINE_STATE.pending,
  "production-running": PRODUCTION_STATE.running,
  "production-paused": PRODUCTION_STATE.paused,
  "production-closed": PRODUCTION_STATE.closed,
  "indicator-unavailable": { label: "Indicador indisponível", glyph: "·", tone: "neutral" },
};

/** Texto exibido quando o indicador não existe. Nunca "0". */
export const NOT_AVAILABLE = "N/A";
