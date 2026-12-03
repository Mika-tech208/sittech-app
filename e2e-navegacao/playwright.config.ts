// Testes de interface da NAVEGAÇÃO GLOBAL (Precision UI — Fase 3). Só contra o ambiente LOCAL isolado:
// Next dev em 127.0.0.1:3102 (este worktree) + gateway 127.0.0.1:54321 sobre o banco ANONIMIZADO.
// Sem dependência nova: usa o Playwright já instalado no worktree precision-ui-fase0.
//   $env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="<fase0>\node_modules"
//   node <fase0>\node_modules\@playwright\test\cli.js test -c e2e-navegacao\playwright.config.ts
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 120_000,
  expect: { timeout: 20_000 },
  reporter: [["list"], ["json", { outputFile: "resultados/resultado.json" }]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3102", // E2E_BASE: integração (03/12) usa outra porta LOCAL
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "desktop", testMatch: /navegacao\.e2e\.ts$/, grep: /@desktop/, dependencies: ["login"], use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } },
    { name: "desktop-1366", testMatch: /navegacao\.e2e\.ts$/, grep: /@1366/, dependencies: ["login"], use: { ...devices["Desktop Chrome"], viewport: { width: 1366, height: 768 } } },
    { name: "tablet", testMatch: /navegacao\.e2e\.ts$/, grep: /@tablet/, dependencies: ["login"], use: { ...devices["Desktop Chrome"], viewport: { width: 768, height: 1024 }, hasTouch: true } },
    { name: "smartphone", testMatch: /navegacao\.e2e\.ts$/, grep: /@smartphone/, dependencies: ["login"], use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, hasTouch: true } },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, dependencies: ["desktop", "desktop-1366", "tablet", "smartphone"], use: { ...devices["Desktop Chrome"] } },
  ],
});
