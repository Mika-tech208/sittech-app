/** Contraste WCAG 2.x entre cores hex (#RRGGBB) ou rgba() sobre um fundo opaco. Puro, sem DOM. */

type RGB = [number, number, number];

function parse(color: string): { rgb: RGB; alpha: number } {
  const c = color.trim();
  const hex = c.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const h = hex[1];
    return { rgb: [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)) as RGB, alpha: 1 };
  }
  const rgba = c.match(/^rgba?\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*(?:,\s*([\d.]+)\s*)?\)$/i);
  if (rgba) {
    return { rgb: [Number(rgba[1]), Number(rgba[2]), Number(rgba[3])], alpha: rgba[4] === undefined ? 1 : Number(rgba[4]) };
  }
  throw new Error(`Cor não suportada: ${color}`);
}

/** Compõe `color` (pode ter alfa) sobre `under` (opaco). */
export function composite(color: string, under: string): RGB {
  const top = parse(color);
  const base = parse(under).rgb;
  return top.rgb.map((v, i) => Math.round(v * top.alpha + base[i] * (1 - top.alpha))) as RGB;
}

function luminance([r, g, b]: RGB): number {
  const lin = [r, g, b].map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * lin[0] + 0.7152 * lin[1] + 0.0722 * lin[2];
}

/**
 * Razão de contraste. `bg` pode ser translúcido: nesse caso informe `under` (a superfície opaca
 * embaixo, ex.: a placa) para compor antes de medir.
 */
export function contrastRatio(fg: string, bg: string, under?: string): number {
  const back = under ? composite(bg, under) : parse(bg).rgb;
  const backHex = `rgb(${back.join(",")})`;
  const front = composite(fg, backHex);
  const a = luminance(front);
  const b = luminance(back);
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}
