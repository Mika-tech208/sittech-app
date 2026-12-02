// Testes de interface do SOFTWARE ORIGINAL (linha de base antes da Precision UI).
// Roda SÓ contra o ambiente local: Next dev em 127.0.0.1:3100 com .env.development.local (gerado por
// e2e/ambiente/preparar.mjs) + gateway 127.0.0.1:54321 + PostgREST sobre o banco ANONIMIZADO sittech_e2e.
// Toda requisição do navegador fora de 127.0.0.1/localhost é BLOQUEADA e reprova o teste (ver fixtures.ts).
// Uso: npm run e2e  (ver e2e/README.md)
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./testes",
  testMatch: /.*\.e2e\.ts$/, // não usar .spec/.test: o vitest coletaria estes arquivos
  outputDir: "./resultados",
  // Referências (linha de base) ficam FORA do git: o texto das telas traz volumes e valores reais da empresa
  // (a cópia anonimiza pessoas, não números). Guardadas localmente em e2e/.referencias/ (ignorado).
  snapshotPathTemplate: "{testDir}/../.referencias/{testFileName}/{arg}-{projectName}{ext}",
  fullyParallel: false,
  workers: 1, // o banco de testes é compartilhado entre os testes que gravam: ordem determinística
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 15_000 },
  reporter: [["list"], ["json", { outputFile: "resultados/resultado.json" }], ["html", { outputFolder: "relatorio-html", open: "never" }]],
  globalSetup: "./ambiente/global-setup.ts",
  use: {
    baseURL: "http://127.0.0.1:3100",
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: "off",
    serviceWorkers: "block", // sem registro de push real no navegador de teste
    permissions: [],
  },
  projects: [
    // Ordem garantida: primeiro tudo que só LÊ (banco recém-recriado pelo global-setup), depois os fluxos que GRAVAM.
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testIgnore: /fluxos-.*\.e2e\.ts$/ },
    { name: "tablet", use: { ...devices["Galaxy Tab S4"], isMobile: false }, testMatch: /tv\.e2e\.ts$/ },
    { name: "desktop-fluxos", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } }, testMatch: /fluxos-.*\.e2e\.ts$/, dependencies: ["desktop", "tablet"] },
    { name: "tablet-fluxos", use: { ...devices["Galaxy Tab S4"], isMobile: false }, testMatch: /fluxos-apontamento\.e2e\.ts$/, dependencies: ["desktop-fluxos"] },
  ],
});
