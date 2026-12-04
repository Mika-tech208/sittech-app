// Testes de interface da Fase 7 — Frente A (Início executivo) e Frente C (Custos mensais, Custo por hora, Faturamento
// mensal, Análise de faturamento). Só contra o ambiente LOCAL isolado: Next 127.0.0.1:3100 (este worktree) + gateway
// 127.0.0.1:54321 → PostgREST 54331 → banco sittech_e2e_fase7fin (cópia de sittech_e2e_integ_modelo + dados-sinteticos.sql).
//   $env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="<fase0>\node_modules"
//   node <fase0>\node_modules\@playwright\test\cli.js test -c e2e-financeiro\playwright.config.ts --project <projeto>
import { defineConfig, devices } from "@playwright/test";

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 30_000 },
  reporter: [["list"], ["json", { outputFile: "resultados/resultado.json" }]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3100",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: desktop },
    // conteúdo (leitura) e gravações: E2E_MODO=antes grava referencia/*.json; E2E_MODO=depois compara com ela.
    { name: "conteudo", testMatch: /conteudo\.e2e\.ts$/, use: desktop },
    { name: "gravacoes", testMatch: /gravacoes\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
    // Fase 8, Frente E: payloads, larguras × temas, teclado, console e capturas antes/depois (fase8-e.e2e.ts).
    { name: "fase8", testMatch: /fase8-e\.e2e\.ts$/, use: desktop },
  ],
});
