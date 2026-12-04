// Testes de interface da Fase 8 / Frente B (Produtividade = /producao-real/indicadores).
// SÓ contra o ambiente LOCAL isolado: Next 127.0.0.1:3100 (worktree f8-b) + gateway 127.0.0.1:54321 → PostgREST 54331 →
// banco sittech_e2e_f8b (cópia anonimizada de sittech_e2e_integ_modelo + perfil sintético). Usa o Playwright do worktree fase0.
import { defineConfig, devices } from "@playwright/test";

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados-pw",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 900_000,
  expect: { timeout: 60_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3100",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "off",
    screenshot: "only-on-failure",
    video: "off",
    actionTimeout: 20_000,
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: desktop },
    { name: "estado", testMatch: /estado\.e2e\.ts$/, use: desktop },
    { name: "interacao", testMatch: /interacao\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
  ],
});
