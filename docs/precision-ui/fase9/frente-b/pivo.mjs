// Junta saídas TSV de sondas-api.mjs numa matriz markdown (linhas = vias, colunas = perfis). Células "A → B" quando há 2 fases.
// Uso: node pivo.mjs a.tsv [b.tsv] [filtro-de-vias-regex]
import fs from "node:fs";
const [a, b, filtro] = process.argv.slice(2);
const ler = (f) => fs.readFileSync(f, "utf8").trim().split(/\r?\n/).slice(1).map((l) => l.split("\t"));
const A = ler(a), B = b && b !== "-" ? ler(b) : null;
const curto = (r) => r.replace(/^200:/, "").replace(/^201:null$/, "201").replace(/^(\d{3}):(42501|P0001|PGRST202|23502|23503)$/, "$1/$2");
const perfis = [...new Set(A.map((x) => x[1]))];
const vias = [...new Set(A.map((x) => x[2]))].filter((v) => !filtro || new RegExp(filtro).test(v));
const m = (T, p, v) => T?.find((x) => x[1] === p && x[2] === v)?.[3];
let out = "| via | " + perfis.join(" | ") + " |\n|---|" + perfis.map(() => "---").join("|") + "|\n";
for (const v of vias) out += `| ${v} | ` + perfis.map((p) => { const x = curto(m(A, p, v) ?? "?"); if (!B) return x; const y = curto(m(B, p, v) ?? "?"); return x === y ? x : `**${x} → ${y}**`; }).join(" | ") + " |\n";
process.stdout.write(out);
