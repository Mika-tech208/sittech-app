// D6: compara saídas do harness. Uso: node comparar.mjs <dir> <ref.json> <outro.json> [...]
// Para cada campo conta em quantas (arquivo × semana) ele difere da referência.
// hash* = sensível à ORDEM das listas; canon* = conteúdo (independe da ordem); porProduto/deficit/lucro/uso = números.
import fs from "node:fs"; import path from "node:path";
const [dir, ...arqs] = process.argv.slice(2);
const L = arqs.map((a) => [a, JSON.parse(fs.readFileSync(path.join(dir, a), "utf8"))]);
const ref = L[0][1];
const j = (o) => JSON.stringify(o);
const pp = (o) => j(Object.fromEntries(Object.entries(o || {}).sort()));
const cont = {}; const detalhes = [];
const marca = (k, info) => { cont[k] = (cont[k] || 0) + 1; if (info) detalhes.push(info); };
let comparacoes = 0;
for (const [nome, s] of L.slice(1)) for (const sem of Object.keys(ref).filter((k) => k !== "modelosRotas")) {
  comparacoes++;
  const a = ref[sem], b = s[sem];
  for (const perfil of Object.keys(a.capacidade)) {
    const x = a.capacidade[perfil], y = b.capacidade[perfil];
    if (x.indisponivel || y.indisponivel) { if (j(x) !== j(y)) marca(`cap.${perfil}.indisp`); continue; }
    if (x.hashBruto !== y.hashBruto) marca(`cap.${perfil}.hashBruto(ordem)`);
    if (x.canon !== y.canon) marca(`cap.${perfil}.canon(conteudo)`);
    if (pp(x.porProduto) !== pp(y.porProduto)) {
      const prods = Object.keys(x.porProduto).filter((p) => j(x.porProduto[p]) !== j(y.porProduto[p]));
      marca(`cap.${perfil}.porProduto`, `${nome} ${sem} ${perfil}: ${prods.map((p) => `${p.slice(0, 6)} aloc ${x.porProduto[p].alocada}->${y.porProduto[p].alocada} gargalo ${x.porProduto[p].gargalo}->${y.porProduto[p].gargalo}`).join("; ")} | deficit ${x.deficitPecas}->${y.deficitPecas} lucro ${(100 * (y.lucroEstimado - x.lucroEstimado) / (Math.abs(x.lucroEstimado) || 1)).toFixed(4)}%`);
    }
    if (x.deficitPecas !== y.deficitPecas) marca(`cap.${perfil}.deficitTotal`);
    if (x.lucroEstimado !== y.lucroEstimado) marca(`cap.${perfil}.lucro(qualquer bit)`);
    if (Math.abs(x.lucroEstimado - y.lucroEstimado) > 1e-6 * Math.max(1, Math.abs(x.lucroEstimado))) marca(`cap.${perfil}.lucro(>1e-6 rel)`);
    if (j(x.uso) !== j(y.uso)) marca(`cap.${perfil}.uso(qualquer bit)`);
    const usoDif = x.uso.some((u, i) => Math.abs(u.usado - y.uso[i].usado) > 1e-9);
    if (usoDif) marca(`cap.${perfil}.uso(>1e-9 h)`);
  }
  for (const k of Object.keys(a.previsao)) if (j(a.previsao[k]) !== j(b.previsao[k])) marca(`prev.${k}`, k.startsWith("canon") || k.startsWith("maquina") ? `${nome} ${sem} prev.${k}: ${a.previsao[k]} -> ${b.previsao[k]}` : null);
  (a.rotas || []).forEach((r, i) => { for (const k of Object.keys(r)) if (j(r[k]) !== j(b.rotas?.[i]?.[k])) marca(`rotas.${k}`); });
  for (const k of Object.keys(a.escala || {})) if (j(a.escala[k]) !== j(b.escala?.[k])) marca(`esc.${k}`, k.startsWith("canon") || k === "coberturaPct" || k === "alocacoes" ? `${nome} ${sem} esc.${k}: ${j(a.escala[k])} -> ${j(b.escala?.[k])}` : null);
}
console.log(`referência ${L[0][0]}; comparações (arquivo×semana): ${comparacoes}`);
for (const [k, v] of Object.entries(cont).sort()) console.log(`  ${k}: ${v}`);
if (detalhes.length) { console.log("detalhes:"); detalhes.forEach((d) => console.log("  " + d)); }
