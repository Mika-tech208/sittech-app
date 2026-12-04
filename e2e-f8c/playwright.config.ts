// Testes de interface da Frente B (Fase 7): Produtividade, Desvios, Paradas, Validação da previsão, Funcionários (produção).
// SÓ contra o ambiente LOCAL isolado: Next 127.0.0.1:3101 (este worktree) + gateway 127.0.0.1:54323 → PostgREST 54333 →
// banco sittech_e2e_f8c (cópia anonimizada de sittech_e2e_integ_modelo + perfil sintético). Usa o Playwright do worktree fase0.
import { defineConfig, devices } from "@playwright/test";

const desktop = { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } };

export default defineConfig({
  testDir: ".",
  testMatch: /.*\.e2e\.ts$/,
  outputDir: "./resultados-pw",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 600_000,
  expect: { timeout: 60_000 },
  reporter: [["list"]],
  use: {
    baseURL: process.env.E2E_BASE || "http://127.0.0.1:3101",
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
    // Estado normalizado de cada tela (abas, filtros, detalhes, perfis): grava a referência (antes = 988cc99) ou compara (depois).
    { name: "estado", testMatch: /estado\.e2e\.ts$/, use: desktop },
    // Só da tela nova: teclado, toque, sem estouro horizontal, contraste.
    { name: "interacao", testMatch: /interacao\.e2e\.ts$/, use: desktop },
    { name: "semantico", testMatch: /semantico.e2e.ts$/, use: desktop },
    { name: "capturas", testMatch: /capturas\.e2e\.ts$/, use: desktop },
  ],
});
