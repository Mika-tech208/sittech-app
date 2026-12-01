/**
 * Sittech Precision UI — tokens em TypeScript (espelho de `tokens.css`).
 *
 * Fonte visual: V5 (`Sittech-Industrial-UI-V5/prototipo/fonte/index.html`, bloco `.app`).
 * Fonte de marca: skill `sittech-marca` (verde #30B09B só como acento; texto sobre verde #1D1D1B).
 *
 * `tokens.css` é o que a tela usa; este arquivo existe para testes (contraste, paridade com o CSS)
 * e para quem precisar de um valor em TS (ex.: gráfico). Os dois são conferidos por teste
 * (`__tests__/tokens.test.ts`): mudar um sem o outro reprova.
 *
 * Nada aqui é regra de negócio: são cores, medidas e tempos de apresentação.
 */

export type PrecisionTheme = "light" | "dark";
export type PrecisionDensity = "comfortable" | "compact";

/** Cores por tema. Chave = nome do token CSS sem o prefixo `--px-`. */
export const colors = {
  light: {
    /* superfícies (V5: --canvas, --plate, --plate2, --sel) */
    canvas: "#ECECE8",
    plate: "#FAFAF8",
    "plate-2": "#F1F1ED",
    selected: "#E8E8E3",
    /* filetes (V5: --rule, --rule2) */
    rule: "#E2E2DD",
    "rule-2": "#C9C9C3",
    /* borda de controle — DERIVADO (não existe na V5): 3:1 contra placa (WCAG 1.4.11) */
    "border-control": "#808079",
    /* texto (V5: --ink, --ink2, --ink3) */
    ink: "#1D1D1B",
    "ink-2": "#45453F",
    "ink-3": "#62625C",
    /* console grafite (V5: --con, --con2, --cink, --cink2, --crule) */
    console: "#1D1D1B",
    "console-2": "#282826",
    "console-ink": "#F4F4F1",
    "console-ink-2": "#B4B4AE",
    "console-rule": "#3A3A35",
    /* marca e semântica (V5: --green, --gink, --gwash, --on-green, --amber, --awash, --red, --rwash) */
    green: "#30B09B",
    "green-ink": "#1A6B5E",
    "green-wash": "#E1F1EE",
    "on-green": "#1D1D1B",
    "green-hover": "#3BBBA6",
    "green-active": "#2A9E8B",
    amber: "#8F5200",
    "amber-wash": "#FAEFDD",
    red: "#B42318",
    "red-wash": "#FAE7E4",
    "on-red": "#FFFFFF",
    /* foco — DERIVADO: verde-texto (o #30B09B dá 2,27:1 sobre o canvas, abaixo de 3:1) */
    focus: "#1A6B5E",
    /* foto/placeholder de produto (V5: --ft-bg, --ft-ink) */
    "photo-bg": "#E2E2DD",
    "photo-ink": "#A3863F",
    /* véu atrás de diálogo */
    scrim: "rgba(15, 15, 14, 0.55)",
  },
  dark: {
    canvas: "#0F0F0E",
    plate: "#181817",
    "plate-2": "#20201E",
    selected: "#262624",
    rule: "#2B2B28",
    "rule-2": "#3D3D39",
    "border-control": "#6E6E68",
    ink: "#EDEDEA",
    "ink-2": "#C2C2BC",
    "ink-3": "#9C9C96",
    console: "#1E1E1C",
    "console-2": "#2A2A27",
    "console-ink": "#F4F4F1",
    "console-ink-2": "#B4B4AE",
    "console-rule": "#3A3A35",
    green: "#30B09B",
    "green-ink": "#45C4AF",
    "green-wash": "rgba(48, 176, 155, 0.14)",
    "on-green": "#1D1D1B",
    "green-hover": "#3BBBA6",
    "green-active": "#2A9E8B",
    amber: "#F2A93B",
    "amber-wash": "rgba(242, 169, 59, 0.12)",
    red: "#F47B6F",
    "red-wash": "rgba(244, 123, 111, 0.13)",
    "on-red": "#1D1D1B",
    focus: "#45C4AF",
    "photo-bg": "#2B2B28",
    "photo-ink": "#C9AE6E",
    scrim: "rgba(0, 0, 0, 0.6)",
  },
} as const;

/** Dentro do console grafite os tons de texto mudam (V5 `.console`). Iguais nos dois temas. */
export const consoleInk = {
  ink: "#F4F4F1",
  "ink-2": "#D2D2CC",
  "ink-3": "#B4B4AE",
  rule: "#3A3A35",
  "green-ink": "#45C4AF",
  red: "#F47B6F",
  amber: "#F2B14F",
} as const;

/** Escala tipográfica (V5). Tamanho mínimo de texto = 12 px. */
export const typography = {
  family: 'var(--font-archivo), "Archivo", "Helvetica Neue", Helvetica, Arial, system-ui, sans-serif',
  size: {
    display: "56px", // V5 .t1
    hero: "44px", // V5 .op-h (console de operação)
    metric: "30px", // V5 .rd-v / .sm-v
    "metric-sm": "24px", // V5 .pd-r .rd-v
    h1: "26px", // V5 .ph h1
    h2: "20px", // V5 .dl h2
    h3: "16px", // V5 .pl-h h2
    body: "14px", // V5 .app
    sm: "13px",
    label: "12.5px", // V5 rótulos/notas
    xs: "12px", // mínimo absoluto
  },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  stretch: { normal: "100%", wide: "110%", wider: "116%", widest: "120%" },
  lineHeight: { tight: 1.05, heading: 1.15, body: 1.45 },
} as const;

/** Espaçamento (V5 usa 14 px como vão de grade e 18 px de recuo de placa). */
export const space = {
  xxs: "2px",
  xs: "4px",
  sm: "8px",
  md: "12px",
  gap: "14px",
  lg: "16px",
  plate: "18px",
  xl: "24px",
  "2xl": "32px",
  "3xl": "48px",
} as const;

export const radius = { xs: "3px", sm: "5px", md: "6px", lg: "8px", xl: "10px", round: "50%" } as const;

export const borderWidth = { hair: "1px", strong: "2px", marker: "3px" } as const;

export const elevation = {
  none: "none",
  overlay: "0 30px 70px rgba(0, 0, 0, 0.35)", // V5 .dl
  toast: "0 12px 30px rgba(0, 0, 0, 0.3)", // V5 .toast
} as const;

/** Alturas de controle e alvos de toque. Em `pointer: coarse` (tablet) todo alvo vira ≥ 44 px. */
export const size = {
  "control-sm": "30px",
  "control-md": "36px",
  "input-md": "38px",
  "control-lg": "56px", // V5 .bt-lg (operação)
  "control-xl": "64px", // V5 .bt-xl / .in-xl
  "icon-button": "32px",
  "touch-target": "44px",
  "table-row": "40px",
  "table-row-compact": "34px",
  topbar: "52px",
  icon: "18px",
} as const;

export const density = {
  comfortable: { "row-h": "40px", "control-h": "36px", "plate-pad": "16px 18px", "cell-pad-x": "10px" },
  compact: { "row-h": "34px", "control-h": "30px", "plate-pad": "12px 14px", "cell-pad-x": "8px" },
} as const;

export const motion = {
  fast: "120ms",
  base: "180ms",
  easing: "cubic-bezier(0.2, 0, 0, 1)",
} as const;

/**
 * Breakpoints (largura mínima). CSS não aceita variável em media query; os mesmos números
 * aparecem como comentário `@custom-media` em `tokens.css` e literais em `precision.css`.
 * Resoluções de referência da V5: 390 (celular), 768 (tablet), 1366 e 1920 (desktop).
 */
export const breakpoints = { phone: 0, tablet: 768, laptop: 1024, desktop: 1366, wide: 1920 } as const;

export const media = {
  tablet: `(min-width: ${breakpoints.tablet}px)`,
  laptop: `(min-width: ${breakpoints.laptop}px)`,
  desktop: `(min-width: ${breakpoints.desktop}px)`,
  wide: `(min-width: ${breakpoints.wide}px)`,
  touch: "(pointer: coarse)",
  reducedMotion: "(prefers-reduced-motion: reduce)",
} as const;

/** Estados interativos (V5: hover = plate2 + borda ink3; pressionado = sel + 1px; desabilitado = 45%). */
export const interaction = {
  "disabled-opacity": "0.45",
  "pressed-shift": "1px",
  "focus-width": "2px",
  "focus-offset": "2px",
} as const;

/** Pares texto/fundo que o teste de contraste confere (≥ 4,5:1 texto normal; ≥ 3:1 não-texto). */
export const contrastPairs: ReadonlyArray<{ name: string; fg: string; bg: string; min: number; on?: string }> = [
  { name: "Texto principal / placa", fg: "ink", bg: "plate", min: 4.5 },
  { name: "Texto principal / canvas", fg: "ink", bg: "canvas", min: 4.5 },
  { name: "Texto secundário / placa", fg: "ink-2", bg: "plate", min: 4.5 },
  { name: "Texto secundário / placa 2", fg: "ink-2", bg: "plate-2", min: 4.5 },
  { name: "Rótulo / placa", fg: "ink-3", bg: "plate", min: 4.5 },
  { name: "Rótulo / canvas", fg: "ink-3", bg: "canvas", min: 4.5 },
  { name: "Rótulo / placa 2", fg: "ink-3", bg: "plate-2", min: 4.5 },
  { name: "Rótulo / selecionado", fg: "ink-3", bg: "selected", min: 4.5 },
  { name: "Verde texto / placa", fg: "green-ink", bg: "plate", min: 4.5 },
  { name: "Verde texto / lavagem verde", fg: "green-ink", bg: "green-wash", on: "plate", min: 4.5 },
  { name: "Crítico / placa", fg: "red", bg: "plate", min: 4.5 },
  { name: "Crítico / lavagem vermelha", fg: "red", bg: "red-wash", on: "plate", min: 4.5 },
  { name: "Atenção / placa", fg: "amber", bg: "plate", min: 4.5 },
  { name: "Atenção / lavagem âmbar", fg: "amber", bg: "amber-wash", on: "plate", min: 4.5 },
  { name: "Texto sobre verde", fg: "on-green", bg: "green", min: 4.5 },
  { name: "Texto sobre vermelho", fg: "on-red", bg: "red", min: 4.5 },
  { name: "Texto do console", fg: "console-ink", bg: "console", min: 4.5 },
  { name: "Texto secundário do console", fg: "console-ink-2", bg: "console-2", min: 4.5 },
  { name: "Foco / canvas (não-texto)", fg: "focus", bg: "canvas", min: 3 },
  { name: "Foco / placa (não-texto)", fg: "focus", bg: "plate", min: 3 },
  { name: "Borda de controle / placa (não-texto)", fg: "border-control", bg: "plate", min: 3 },
];

export const tokens = { colors, consoleInk, typography, space, radius, borderWidth, elevation, size, density, motion, breakpoints, media, interaction } as const;
export default tokens;
