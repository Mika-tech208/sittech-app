// Fase 9 (Frentes G/H/F2 — refinos). Só contra o ambiente LOCAL isolado do bloco: Next 127.0.0.1:3103 + gateway 54322 → PostgREST 54332.
// Sessões reaproveitadas de e2e-financeiro/.auth (login.e2e.ts daquele harness).
//   bash e2e-financeiro/f9/pw.sh e2e-financeiro/f9 <projeto>
import { defineConfig, devices } from "@playwright/test";

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 300_000,
  expect: { timeout: 30_000 },
  reporter: [["list"]],
  use: { baseURL: process.env.E2E_BASE || "http://127.0.0.1:3103", locale: "pt-BR", timezoneId: "America/Sao_Paulo", trace: "retain-on-failure", screenshot: "only-on-failure", video: "off", serviceWorkers: "block" },
  projects: [
    { name: "toque", testMatch: /toque\.e2e\.ts$/, use: desktop },
    { name: "confirmacao", testMatch: /confirmacao\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
  ],
});
