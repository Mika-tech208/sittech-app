// compara duas varreduras de telas.mjs: tabela markdown perfil x rota, célula "bloq/R$/R$0/—" antes → depois
import fs from "node:fs";
const [a, b] = process.argv.slice(2);
const ler = (f) => { const [h, ...ls] = fs.readFileSync(f, "utf8").trim().split(/\r?\n/); const H = h.split("\t"); return ls.map((l) => Object.fromEntries(l.split("\t").map((v, i) => [H[i], v]))); };
const A = ler(a), B = b ? ler(b) : null;
const perfis = [...new Set(A.map((x) => x.perfil))], rotas = [...new Set(A.map((x) => x.rota))];
const cel = (r) => r ? (r.bloqueado === "1" ? "bloq" : "aberta") + ` ${r["R$"]}/${r["R$0,00"]}/${r["—"]}` + (r.rede_valores_monetarios !== "0" ? ` rede:${r.rede_valores_monetarios}` : "") : "?";
let o = "| perfil | " + rotas.join(" | ") + " |\n|---|" + rotas.map(() => "---").join("|") + "|\n";
for (const p of perfis) o += `| ${p} | ` + rotas.map((ro) => { const x = cel(A.find((r) => r.perfil === p && r.rota === ro)); if (!B) return x; const y = cel(B.find((r) => r.perfil === p && r.rota === ro)); return x === y ? x : `**${x} → ${y}**`; }).join(" | ") + " |\n";
process.stdout.write(o);
