// Testes de interface da Fase 8 (Frente D: Máquinas, Usuários, Relatórios). Só contra o ambiente LOCAL isolado:
// Next dev 127.0.0.1:3102 + gateway 127.0.0.1:54324 → PostgREST 54334 → banco sittech_e2e_f8d.
// Usa o Playwright do worktree precision-ui-fase0 (sem dependência nova). E2E_ROTULO=antes|depois escolhe a pasta dos retratos.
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
  reporter: [["list"], ["json", { outputFile: "resultados/resultado.json" }]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3102",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 20_000,
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: desktop },
    { name: "estado", testMatch: /estado\.e2e\.ts$/, use: desktop },
    { name: "gravacoes", testMatch: /gravacoes\.e2e\.ts$/, use: desktop },
    { name: "comparar", testMatch: /comparar\.e2e\.ts$/, use: desktop },
    { name: "medidas", testMatch: /medidas\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
  ],
});
