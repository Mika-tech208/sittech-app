// Config SÓ para as cópias diagnósticas (*.diag.ts), que ficam fora da coleta padrão de propósito:
// elas reproduzem 8 falhas PREEXISTENTES e não devem deixar `npx vitest run src/__golden__` vermelho.
// Uso: npx vitest run --config src/__golden__/diagnostico/vitest.diag.config.ts
import { defineConfig, mergeConfig } from "vitest/config";
import path from "path";
import base from "../../../vitest.config";

export default mergeConfig(base, defineConfig({
  root: path.resolve(__dirname, "../../.."),
  test: { include: ["src/__golden__/diagnostico/*.diag.ts"] },
}));
