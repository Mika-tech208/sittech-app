// Testes de interface da tela ESCALA DE PRODUÇÃO (Precision UI — Fase 6). SÓ contra o ambiente LOCAL isolado:
// Next em 127.0.0.1:3101 (este worktree) + gateway 127.0.0.1:54323 → PostgREST 54333 → banco sittech_e2e_escala
// (cópia de sittech_e2e_integ_modelo + dados-sinteticos.sql). Sem dependência nova: usa o Playwright do worktree precision-ui-fase0.
//   $env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="<fase0>\node_modules"
//   node <fase0>\node_modules\@playwright\test\cli.js test -c e2e-escala\playwright.config.ts --project <projeto>
import { defineConfig, devices } from "@playwright/test";

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados-pw",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 240_000,
  expect: { timeout: 30_000 },
  reporter: [["list"], ["json", { outputFile: "resultados-pw/resultado.json" }]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3101",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: desktop },
    // Estado normalizado da tela (semanas × perfis × cenários): grava a referência (antes, 988cc99) ou compara (depois).
    { name: "estado", testMatch: /estado\.e2e\.ts$/, use: desktop },
    // Ações que gravam (troca, bloqueio, liberação, gerar 409, PDF): grava o dump normalizado do banco por prefixo.
    { name: "acoes", testMatch: /acoes\.e2e\.ts$/, use: desktop },
    // Interação, acessibilidade e responsividade (só da tela nova).
    { name: "interacao", testMatch: /interacao\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
  ],
});
