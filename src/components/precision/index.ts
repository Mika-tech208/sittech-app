/**
 * Sittech Precision UI — componentes de apresentação puros (Fase 1 / Frente A).
 * Nenhum componente importa dados, Supabase, motores (`src/features/**`), hooks do app
 * ou permissões. Estado, tom e textos chegam prontos por props.
 * NÃO exporta `fonts.ts` de propósito (a fonte local só é carregada pelo catálogo).
 */
export { PrecisionRoot } from "./PrecisionRoot";
export type { PrecisionRootProps } from "./PrecisionRoot";
export { Button, IconButton, Spinner } from "./Button";
export type { ButtonProps, IconButtonProps, ButtonVariant, ButtonSize } from "./Button";
export { Input, Select, Checkbox, Radio, RadioGroup } from "./Field";
export type { InputProps, SelectProps, SelectOption, CheckboxProps, RadioProps, RadioGroupProps } from "./Field";
export { Tooltip } from "./Tooltip";
export { Badge } from "./Badge";
export { Alert } from "./Alert";
export type { AlertTone } from "./Alert";
export { Dialog, Drawer } from "./Overlay";
export { Tabs } from "./Tabs";
export type { TabItem } from "./Tabs";
export { Skeleton, LoadingState, EmptyState, ErrorState } from "./Feedback";
export { PageHeader, SectionHeader, Plate } from "./PageHeader";
export { DataTable } from "./DataTable";
export type { DataTableColumn, DataTableProps, SortState, SortDirection, DataTableStatus } from "./DataTable";
export { Metric, MetricGroup, FinancialMetric, formatMetricValue } from "./Metric";
export { InstrumentConsole } from "./InstrumentConsole";
export { CapacityMeter, ProductionProgress, formatPercentDisplay } from "./Meter";
export { OperationalStatus, SeverityIndicator } from "./Status";
export { MachineTile } from "./MachineTile";
export type { MachineTileState, MachineStop } from "./MachineTile";
export { ProcessFlow, RouteFlow } from "./ProcessFlow";
export type { FlowStep, Route } from "./ProcessFlow";
export { PeriodSelector, WeekSelector } from "./Selectors";
export type { PeriodOption } from "./Selectors";
export { SchedulingGrid } from "./SchedulingGrid";
export type { SchedulingCell, SchedulingColumn, SchedulingRow } from "./SchedulingGrid";
export * from "./semantics";
export { tokens } from "./tokens";
export type { PrecisionTheme, PrecisionDensity } from "./tokens";
