// Config SÓ para simular propostas de arredondamento sobre os golden masters (ver arredondamento.setup.ts).
// Uso: CI=true ARREDONDAMENTO_PROPOSTA=A_abs1e9 npx vitest run --config src/__golden__/diagnostico/vitest.arredondamento.config.ts
import { defineConfig, mergeConfig } from "vitest/config";
import path from "path";
import base from "../../../vitest.config";

export default mergeConfig(base, defineConfig({
  root: path.resolve(__dirname, "../../.."),
  test: {
    // ARREDONDAMENTO_INCLUDE (opcional, vírgulas) troca o alvo — ex.: testes unitários dos motores.
    include: process.env.ARREDONDAMENTO_INCLUDE ? process.env.ARREDONDAMENTO_INCLUDE.split(",") : ["src/__golden__/*.golden.test.ts", "src/__golden__/*.guarda.test.ts"],
    setupFiles: ["src/__golden__/diagnostico/arredondamento.setup.ts"],
  },
}));
