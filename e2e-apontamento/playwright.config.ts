// Testes de interface do APONTAMENTO (Precision UI — Fase 6). Só contra o ambiente LOCAL isolado:
// Next dev 127.0.0.1:3103 (este worktree) + gateway 127.0.0.1:54322 → PostgREST 54332 → banco sittech_e2e_apont
// (cópia de sittech_e2e_integ_modelo + dados-sinteticos.sql). Sem dependência nova: usa o Playwright do worktree precision-ui-fase0.
//   $env:PLAYWRIGHT_BROWSERS_PATH="0"; $env:NODE_PATH="<fase0>\node_modules"
//   node <fase0>\node_modules\@playwright\test\cli.js test -c e2e-apontamento\playwright.config.ts --project <projeto>
// E2E_ROTULO=antes|depois decide onde os retratos (JSON) e as capturas são gravados; a comparação é o projeto "comparar".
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
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3103",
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
    // retrato da tela (grades 22/30/50, retroativo, formulários, perfis, Apontamentos realizados) → <rotulo>/estado-*.json
    { name: "estado", testMatch: /estado\.e2e\.ts$/, use: desktop },
    // fluxos que gravam (banco recriado no início) → <rotulo>/gravacoes/*.json
    { name: "gravacoes", testMatch: /gravacoes\.e2e\.ts$/, use: desktop },
    // ANTES × DEPOIS: compara os JSON das duas pastas (exige igualdade)
    { name: "comparar", testMatch: /comparar\.e2e\.ts$/, use: desktop },
    // toque (hasTouch), alvos ≥ 56/64 px, teclado, estados vazio/carregando/erro, duplo toque
    { name: "toque", testMatch: /toque\.e2e\.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
    // refino: "N paradas agora" = ocorrências abertas das máquinas da grade (mesma fonte do cartão PARADA AGORA)
    { name: "paradas", testMatch: /paradas\.e2e\.ts$/, use: desktop },
  ],
});
