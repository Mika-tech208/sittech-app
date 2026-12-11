// D6: resumo por semana do perfil SEM preço (prioridade neutra = todos empatados) nas 5 ordens físicas do banco (main) × experimental.
// Uso: node resumo.mjs <dir> [perfil]   (perfil padrão: semPreco)
import fs from "node:fs"; import path from "node:path";
const dir = process.argv[2]; const perfil = process.argv[3] || "semPreco";
const bancos = ["base", "s1", "s2", "s3", "s4"];
const main = bancos.map((b) => JSON.parse(fs.readFileSync(path.join(dir, `main-${b}.json`), "utf8")));
const exp = JSON.parse(fs.readFileSync(path.join(dir, "exp-base.json"), "utf8"));
const curto = (id) => id.slice(0, 6);
const linhas = [];
let semanasAfetadas = 0;
for (const s of Object.keys(exp).filter((k) => k !== "modelosRotas")) {
  const cs = main.map((m) => m[s].capacidade[perfil]);
  if (cs[0].indisponivel) { linhas.push(`| ${s} | indisponível (rotas alternativas) | — | — | — | — |`); continue; }
  const e = exp[s].capacidade[perfil];
  const resultados = new Set(cs.map((c) => JSON.stringify(c.resultadosNum ?? c.porProduto)));
  const def = cs.map((c) => c.deficitPecas); const luc = cs.map((c) => c.lucroEstimado);
  const ref = Math.max(...luc.map(Math.abs)) || 1;
  const prods = new Set();
  for (const p of Object.keys(e.porProduto)) { const vals = new Set(cs.map((c) => c.porProduto[p]?.alocada)); if (vals.size > 1) prods.add(curto(p)); }
  const ops = {};
  cs.forEach((c) => c.uso.forEach((u) => { (ops[u.op] ??= []).push(u.pct ?? 0); }));
  const usoVar = Object.entries(ops).filter(([, v]) => Math.max(...v) - Math.min(...v) > 0.05).map(([op, v]) => `${op} ${Math.min(...v).toFixed(1)}–${Math.max(...v).toFixed(1)}%`);
  if (resultados.size > 1) semanasAfetadas++;
  linhas.push(`| ${s} | ${resultados.size} | ${Math.min(...def)}–${Math.max(...def)} (exp ${e.deficitPecas}) | ${(100 * (Math.max(...luc) - Math.min(...luc)) / ref).toFixed(1)}% | ${[...prods].join(", ") || "—"} | ${usoVar.join("; ") || "—"} |`);
}
console.log(`perfil ${perfil}: semanas com resultado diferente entre ordens do banco (main): ${semanasAfetadas}`);
console.log("| Semana | Resultados distintos nas 5 ordens (main) | Déficit total, peças (main mín–máx; exp) | Oscilação do lucro estimado (main) | Produtos com capacidade diferente | Utilização por operação que oscila (main) |");
console.log("|---|---|---|---|---|---|");
linhas.forEach((l) => console.log(l));
