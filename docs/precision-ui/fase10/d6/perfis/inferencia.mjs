// D6 perfis: quanto a ORDEM e as QUANTIDADES revelam da rentabilidade relativa (lucro/hora) — sem nenhum valor em R$.
// Uso: node inferencia.mjs <arquivo perfis-*.json do admin>. A "verdade" é a ordem da alocação do admin (maior lucro/hora primeiro).
import fs from "node:fs";
const o = JSON.parse(fs.readFileSync(process.argv[2], "utf8")).admin.semanas;
const lg2fat = (n) => { let s = 0; for (let i = 2; i <= n; i++) s += Math.log2(i); return s; };
const todos = new Set(); const paresOrdem = new Set(); let bitsTot = 0;
let qPares = 0, qCertos = 0, qSemanas = 0; const paresQtd = new Set();
console.log("semana | itens | bits da ordem (log2 n!) | pares revelados pela ordem | pares deduzíveis só pelas quantidades (fator 1/2/3/5) | acerto");
for (const [s, w] of Object.entries(o)) {
  const c1 = w.cap.tela_x1; if (!c1 || c1.indisponivel) { console.log(`${s} | ${w.itens} | rotas alternativas: indisponível | — | — | —`); continue; }
  const ordem = c1.ordem; const pos = new Map(ordem.map((id, i) => [id, i])); ordem.forEach((id) => todos.add(id));
  for (let i = 0; i < ordem.length; i++) for (let j = i + 1; j < ordem.length; j++) paresOrdem.add([ordem[i], ordem[j]].sort().join("|"));
  bitsTot += lg2fat(ordem.length);
  // quantidades: produto atendido integralmente × produto com déficit ⇒ "o atendido vale mais" (dedução ingênua)
  let ded = 0, cert = 0;
  for (const f of [1, 2, 3, 5]) {
    const c = w.cap[`tela_x${f}`]; const pp = Object.entries(c.porProduto);
    for (const [a, [, da]] of pp) for (const [b, [, db]] of pp) if (da <= 1e-9 && db > 1e-9) {
      const k = [a, b].sort().join("|"); if (paresQtd.has(k + f)) continue; paresQtd.add(k + f); ded++; if (pos.get(a) < pos.get(b)) cert++;
    }
  }
  qPares += ded; qCertos += cert; qSemanas++;
  console.log(`${s} | ${ordem.length} | ${lg2fat(ordem.length).toFixed(1)} | ${ordem.length * (ordem.length - 1) / 2} | ${ded} | ${ded ? ((100 * cert) / ded).toFixed(0) + "%" : "—"}`);
}
const n = todos.size;
console.log(`\nprodutos distintos nas semanas com alocação: ${n}; pares possíveis entre eles: ${n * (n - 1) / 2}; pares revelados pela ordem somando as semanas: ${paresOrdem.size} (${((100 * paresOrdem.size) / (n * (n - 1) / 2)).toFixed(0)}%)`);
console.log(`bits somados das ordens semanais: ${bitsTot.toFixed(1)}; ordem completa dos ${n} produtos = ${lg2fat(n).toFixed(1)} bits`);
console.log(`quantidades (sem ordem): ${qPares} deduções de par em ${qSemanas} semanas × 4 fatores, acerto ${qPares ? ((100 * qCertos) / qPares).toFixed(0) : 0}%`);
