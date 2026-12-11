// A3: compara o resultado OPERACIONAL de cada perfil com o do administrador (mesmo banco) e entre as 5 ordens físicas,
// e varre o que trafega na rede (chaves) por termos financeiros/prioridade. Uso: node comparar-a3.mjs <dir> <rotulo>
import fs from "node:fs";
const [dir, rot] = process.argv.slice(2);
const bancos = ["base", "s1", "s2", "s3", "s4"];
const J = Object.fromEntries(bancos.map((b) => [b, JSON.parse(fs.readFileSync(`${dir}/a3-${rot}-${b}.json`, "utf8"))]));
const PROIBIDAS = /valor|preco|preço|custo|margem|lucro|receita|rank|score|pontua|prioridade|ordem/i;
const casos = Object.keys(J.base.admin.semanas);
console.log(`# A3 ${rot}: ${casos.length} casos (15 semanas × cargas 1,2,3,5) por perfil, 5 ordens físicas do banco`);
console.log("perfil | abre a Capacidade | cálculo | casos ≠ admin (5 ordens) | casos instáveis entre ordens | rotas alternativas (casos indisponíveis = admin) | ordem exibida = prioridade? | chaves na rede | chaves proibidas");
for (const p of Object.keys(J.base)) {
  const d = J.base[p];
  if (!d.acessoCapacidade) { console.log(`${p} | não (tela: acesso negado; rota: 403) | — | — | — | — | — | — | —`); continue; }
  let dif = 0, inst = 0, ind = 0, indAdm = 0, ordemIgualPrioridade = 0; const chaves = new Set();
  for (const k of casos) {
    for (const b of bancos) if (J[b][p].semanas[k].hashOp !== J[b].admin.semanas[k].hashOp) dif++;
    if (new Set(bancos.map((b) => J[b][p].semanas[k].hashOp)).size > 1) inst++;
    if (d.semanas[k].op === "INDISPONIVEL") ind++;
    if (J.base.admin.semanas[k].op === "INDISPONIVEL") indAdm++;
    const oa = J.base.admin.semanas[k].ordemExibida, op = d.semanas[k].ordemExibida;
    if (!d.calculoLocal && oa && op && oa.length > 1 && JSON.stringify(oa) === JSON.stringify(op)) ordemIgualPrioridade++;
    (d.semanas[k].redeChaves || []).forEach((c) => chaves.add(c.replace(/"|:/g, "")));
  }
  const proib = [...chaves].filter((c) => PROIBIDAS.test(c));
  console.log([p, "sim", d.calculoLocal ? "local (admin)" : "servidor", dif, inst, `${ind} (admin ${indAdm})`, d.calculoLocal ? "sim (é a do admin)" : `${ordemIgualPrioridade} casos coincidem por acaso`, d.calculoLocal ? "—" : [...chaves].sort().join(","), proib.length ? proib.join(",") : "nenhuma"].join(" | "));
}
