/**
 * Archivo (SIL OFL 1.1) servida localmente — origem e hashes em `src/app/fonts/archivo/ORIGEM.md`.
 * Fonte variável com eixos de largura (wdth 62–125) e peso (wght 100–900): a V5 usa
 * `font-stretch` de 106% a 122% nos numerais e títulos.
 *
 * Uso atual: SÓ o catálogo `/dev/precision-ui`. Exposta como `--font-archivo`; `tokens.css`
 * já tem fallback ("Helvetica Neue", Arial…) para quando a variável não existir.
 */
import localFont from "next/font/local";

export const archivo = localFont({
  src: "../../app/fonts/archivo/Archivo-wdth-wght.ttf",
  variable: "--font-archivo",
  weight: "100 900",
  style: "normal",
  display: "swap",
  declarations: [{ prop: "font-stretch", value: "62% 125%" }],
  adjustFontFallback: "Arial",
});
