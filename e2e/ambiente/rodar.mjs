// Executa os testes de interface com o navegador instalado DENTRO do projeto (node_modules/playwright-core/.local-browsers).
// Uso: npm run e2e [-- <filtros do playwright>]
import { spawnSync } from "node:child_process";
const r = spawnSync(process.platform === "win32" ? "npx.cmd" : "npx", ["playwright", "test", "-c", "e2e/playwright.config.ts", ...process.argv.slice(2)], {
  stdio: "inherit", shell: process.platform === "win32", env: { ...process.env, PLAYWRIGHT_BROWSERS_PATH: "0" },
});
process.exit(r.status ?? 1);
