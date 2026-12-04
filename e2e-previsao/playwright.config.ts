// Testes de interface da tela PREVISÃO SEMANAL (Precision UI — Fase 5). Só contra o ambiente LOCAL isolado:
// Next dev em 127.0.0.1:3101 (este worktree) + gateway 127.0.0.1:54323 → PostgREST 54333 → banco sittech_e2e_previsao
// (cópia do sittech_e2e + dados-sinteticos.sql). Sem dependência nova: usa o Playwright do worktree precision-ui-fase0.
//   $env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="<fase0>\node_modules"
//   node <fase0>\node_modules\@playwright\test\cli.js test -c e2e-previsao\playwright.config.ts --project <projeto>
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
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3101", // E2E_BASE: integração (03/12) usa outra porta LOCAL
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    serviceWorkers: "block",
  },
  projects: [
    { name: "login", testMatch: /login\.e2e\.ts$/, use: desktop },
    // ANTES: roda uma vez sobre o código de feat/precision-ui-produtos SEM mudanças (grava referencia/*.json e imagens antes-*).
    { name: "antes", testMatch: /antes\.e2e\.ts$/, use: desktop },
    // DEPOIS: conteúdo idêntico à referência, gravação/persistência, simulação, PDF, permissões.
    { name: "previsao", testMatch: /previsao\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
    // refino de ergonomia (Fase 5b): faixa única, atalho Novo item, status espelhado, perfis, nomes longos/valores extremos.
    { name: "refino", testMatch: /refino\.e2e\.ts$/, use: desktop },
    // tabela integrada (04/12): régua por produto gravada uma vez no código de base (635c457) e testes próprios da tabela.
    { name: "antes-tabela", testMatch: /antes-tabela\.e2e\.ts$/, use: desktop },
    { name: "tabela", testMatch: /tabela\.e2e\.ts$/, testIgnore: /antes-tabela/, use: desktop },
  ],
});
