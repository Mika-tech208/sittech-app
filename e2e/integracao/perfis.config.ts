// Config da matriz de perfis da integração (03/12). Só LOCAL: E2E_BASE precisa ser 127.0.0.1.
import { defineConfig, devices } from "@playwright/test";
const base = process.env.E2E_BASE || "";
if (!/^http:\/\/127\.0\.0\.1:\d+$/.test(base)) throw new Error("E2E_BASE precisa ser http://127.0.0.1:<porta>");
export default defineConfig({
  testDir: ".",
  testMatch: /perfis\.e2e\.ts$/,
  outputDir: process.env.E2E_SAIDA_PERFIS + "-resultados",
  workers: 1,
  retries: 0,
  reporter: [["list"]],
  use: { ...devices["Desktop Chrome"], baseURL: base, locale: "pt-BR", timezoneId: "America/Sao_Paulo" },
});
