// D6 perfis: compara cada perfil com o ADMIN (mesmo banco) e a estabilidade entre as 5 ordens físicas.
// Uso: node comparar-perfis.mjs <dir> <rotulo>   (lê perfis-<rotulo>-{base,s1..s4}.json). Saída só com contagens.
import fs from "node:fs";
const [dir, rot] = process.argv.slice(2);
const bancos = ["base", "s1", "s2", "s3", "s4"];
const J = Object.fromEntries(bancos.map((b) => [b, JSON.parse(fs.readFileSync(`${dir}/perfis-${rot}-${b}.json`, "utf8"))]));
const perfis = Object.keys(J.base);
const semanas = Object.keys(J.base.admin.semanas);
const op = (c) => (c?.indisponivel ? "IND" : JSON.stringify([c.porProduto, c.deficit, c.uso])); // resultado operacional (sem a ordem de exibição)
console.log(`# ${rot}: perfis × admin (15 semanas × fatores 1,2,3,5 = ${semanas.length * 4} casos por variante; 5 ordens físicas)`);
console.log("perfil | acessa Capacidade | vê preço | dados lidos (func/custos fixos/produtos c/ preço) | ordem lucro/h = admin | variante | casos ≠ admin (base) | semanas ≠ admin | casos instáveis nas 5 ordens | Previsão ≠ admin (análise/capMax/observ.) | rotas ≠ admin");
for (const p of perfis) {
  const d = J.base[p];
  for (const v of ["tela", "servidor", "servidorTodos"]) {
    let dif = 0, inst = 0; const semDif = new Set();
    for (const s of semanas) for (const k of Object.keys(d.semanas[s].cap).filter((k) => k.startsWith(v + "_"))) {
      const ref = op(J.base.admin.semanas[s].cap["tela_" + k.split("_")[1]]);
      if (op(d.semanas[s].cap[k]) !== ref) { dif++; semDif.add(s); }
      if (new Set(bancos.map((b) => op(J[b][p].semanas[s].cap[k]))).size > 1) inst++;
    }
    let pa = 0, pc = 0, po = 0, ro = 0;
    for (const s of semanas) {
      const a = J.base.admin.semanas[s], x = d.semanas[s];
      if (x.previsao.analise !== a.previsao.analise) pa++;
      if (x.previsao.capMax !== a.previsao.capMax) pc++;
      if (x.previsao.observacoes !== a.previsao.observacoes) po++;
      if (x.rotas !== a.rotas) ro++;
    }
    console.log([p, d.acessoCapacidade ? "sim" : "não", d.verPreco ? "sim" : "não", `${d.dados.funcionarios}/${d.dados.fixedCosts}/${d.dados.produtosComPreco}`, d.dados.ordemLucroHora === J.base.admin.dados.ordemLucroHora ? "sim" : "NÃO", v, dif, semDif.size, inst, `${pa}/${pc}/${po}`, ro].join(" | "));
  }
}
