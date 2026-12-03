// Integração Precision UI × main (03/12): gera uma CÓPIA da suíte antiga (e2e/testes + e2e/ambiente) apontada para o
// ambiente isolado da integração, SEM alterar a suíte original (que outros agentes usam na 3100/54321/sittech_e2e).
//   node e2e/integracao/copiar-suite-antiga.mjs <pasta-destino>
// Na cópia: gateway/baseURL/banco por variável (E2E_GATEWAY, E2E_BASE, E2E_DB), .auth próprio, referências em
// E2E_REFS (gravadas contra a main atual SEM redesign) e a checagem do .env do app em E2E_APP_DIR. Sem reset do sittech_e2e.
import fs from "node:fs";
import path from "node:path";

const origem = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..");
const destino = path.resolve(process.argv[2] || "");
if (!process.argv[2] || destino.startsWith(origem)) throw new Error("informe uma pasta de destino FORA de e2e/");
fs.rmSync(destino, { recursive: true, force: true });
for (const d of ["testes", "ambiente", "motores"]) fs.cpSync(path.join(origem, d), path.join(destino, d), { recursive: true });
fs.copyFileSync(path.join(origem, ".env.e2e.local"), path.join(destino, ".env.e2e.local"));

const trocar = (arq, pares) => {
  const p = path.join(destino, arq);
  let s = fs.readFileSync(p, "utf8");
  for (const [a, b] of pares) { if (!s.includes(a)) throw new Error(`${arq}: trecho não encontrado: ${a}`); s = s.split(a).join(b); }
  fs.writeFileSync(p, s);
};
trocar("ambiente/global-setup.ts", [
  ['path.join(__dirname, "..", "..", ".env.development.local")', 'path.join(process.env.E2E_APP_DIR!, ".env.development.local")'],
  ["if (!process.env.E2E_SEM_RESET) {", "if (false) { // integração: o banco sittech_e2e_integ é recriado por criar-banco.sh, nunca o sittech_e2e"],
]);
trocar("testes/fluxos-apontamento.e2e.ts", [['"http://127.0.0.1:54321/rest/v1/rpc/excluir_apontamento_producao"', '`${process.env.E2E_GATEWAY}/rest/v1/rpc/excluir_apontamento_producao`']]);
trocar("testes/fluxos-reabrir-periodo.e2e.ts", [
  ['"-d", "sittech_e2e", "-v"', '"-d", process.env.E2E_DB!, "-v"'],
]);
// motores/*.sql com trava de nome de banco (flags-ligar/restaurar): aceitam o banco da integração
for (const f of fs.readdirSync(path.join(destino, "motores")).filter((f) => f.endsWith(".sql"))) {
  const p = path.join(destino, "motores", f);
  fs.writeFileSync(p, fs.readFileSync(p, "utf8").split("'sittech_e2e'").join("'sittech_e2e_integ'"));
}
trocar("testes/fluxos-reabrir-periodo.e2e.ts", [['"/mnt/c/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/motores"', 'process.env.E2E_MOTORES_WSL!']]);

const config = fs.readFileSync(path.join(origem, "playwright.config.ts"), "utf8")
  .replace('snapshotPathTemplate: "{testDir}/../.referencias/{testFileName}/{arg}-{projectName}{ext}"', 'snapshotPathTemplate: process.env.E2E_REFS + "/{testFileName}/{arg}-{projectName}{ext}"')
  .replace('baseURL: "http://127.0.0.1:3100"', "baseURL: process.env.E2E_BASE")
  .replace('reporter: [["list"], ["json", { outputFile: "resultados/resultado.json" }], ["html", { outputFolder: "relatorio-html", open: "never" }]]', 'reporter: [["list"], ["json", { outputFile: process.env.E2E_RESULTADO || "resultados/resultado.json" }]]');
if (!config.includes("process.env.E2E_REFS") || !config.includes("process.env.E2E_BASE")) throw new Error("config: trocas falharam");
fs.writeFileSync(path.join(destino, "playwright.config.ts"), config);
for (const v of ["E2E_GATEWAY", "E2E_BASE", "E2E_DB", "E2E_REFS", "E2E_APP_DIR", "E2E_MOTORES_WSL"]) if (!process.env[v]) console.warn(`lembrete: defina ${v} ao rodar`);
console.log("cópia pronta em", destino);
