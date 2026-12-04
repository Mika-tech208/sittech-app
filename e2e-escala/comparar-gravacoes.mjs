// Compara resultados/gravacoes-antes.json × gravacoes-depois.json (gravações no banco + o que a tela mostrou).
// Tira só o que é volátil por natureza (carimbos de tempo, hashes e códigos do PDF, que levam o instante da geração).
import fs from "node:fs";
const ler = (p) => JSON.parse(fs.readFileSync(new URL(`./resultados/gravacoes-${p}.json`, import.meta.url), "utf8"));
const vol = /(^id$|Id$|_id$|Em$|_em$|^em$|hash|sha|codigo|^geradoEm|nomeServidor|^at$|token|digest)/i;
const limpar = (o) => JSON.parse(JSON.stringify(o, (k, v) => (k && vol.test(k) && k !== "fonte_digest" ? "<volátil>" : typeof v === "string" ? v.replace(/\d{2}\/\d{2}\/\d{4}( às)? \d{2}:\d{2}(:\d{2})?/g, "<data-hora>").replace(/\/verificar\/[0-9a-f-]{36}/g, "/verificar/<id-do-relatorio>").replace(/\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|[+-]\d{2}:\d{2})?/g, "<instante>") : v)));
// refino (Fase 7): rótulos por argumento (padrão antes × depois), ex.: node comparar-gravacoes.mjs tip refino
const [A = "antes", B = "depois"] = process.argv.slice(2);
const a = limpar(ler(A)), d = limpar(ler(B));
let dif = 0;
for (const k of new Set([...Object.keys(a.banco), ...Object.keys(d.banco), ...Object.keys(a.tela).map((x) => "tela." + x)])) {
  const [x, y] = k.startsWith("tela.") ? [a.tela[k.slice(5)], d.tela[k.slice(5)]] : [a.banco[k], d.banco[k]];
  const igual = JSON.stringify(x) === JSON.stringify(y);
  if (!igual) dif++;
  console.log(`${igual ? "IGUAL    " : "DIFERENTE"} ${k}${Array.isArray(x) ? ` (${x.length})` : ""}`);
  if (!igual) { fs.writeFileSync(new URL(`./resultados/dif-${k}.json`, import.meta.url), JSON.stringify({ antes: x, depois: y }, null, 2)); }
}
console.log(dif === 0 ? "RESULTADO: gravações e respostas IDÊNTICAS" : `RESULTADO: ${dif} diferença(s)`);
process.exit(dif ? 1 : 0);
