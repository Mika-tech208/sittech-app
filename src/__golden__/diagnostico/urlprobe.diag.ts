// Sonda de diagnóstico (fora da coleta padrão) para as 4 falhas de relatorios/__tests__/arquivo.test.ts.
// Prova: no ambiente jsdom (consumer "client" do Vite), `new URL("<literal>", import.meta.url)` é REESCRITO pelo
// plugin `vite:asset-import-meta-url` (node_modules/vite/dist/node/chunks/node.js) para `new URL("/src/...", '' + import.meta.url)`
// e vira http://localhost:3000/src/... ; a mesma URL montada a partir de uma VARIÁVEL não é reescrita e é file:.
// O plugin não depende do sistema operacional -> a causa NÃO é "Windows".
// Uso: npx vitest run --config src/__golden__/diagnostico/vitest.diag.config.ts urlprobe
import { it, expect } from "vitest";
import { existsSync } from "node:fs";

it("sonda: URL com variável é file: e existe; a MESMA URL literal é reescrita para http://localhost:3000", () => {
  const rel = "../../app/relatorios/page.tsx";
  const comVariavel = new URL(rel, import.meta.url);
  const comLiteral = new URL("../../app/relatorios/page.tsx", import.meta.url);
  expect(import.meta.url.startsWith("file:")).toBe(true);
  expect(comVariavel.protocol).toBe("file:");
  expect(existsSync(comVariavel)).toBe(true);
  expect(comLiteral.href).toBe("http://localhost:3000/src/app/relatorios/page.tsx");
});
