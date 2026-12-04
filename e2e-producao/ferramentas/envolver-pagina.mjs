// Aplica a mudança SÓ DE JSX da Frente B numa página: (1) imports do DS + CSS; (2) o cabeçalho antigo (stx-header/h1)
// vira <PrecisionRoot><PageHeader title=…/> com o MESMO texto; (3) fecha o PrecisionRoot antes do fim do
// stx-content-wrapper; (4) aria-pressed nas abas da página. Nenhum hook, estado, handler, condição ou ordem muda.
// Uso: node envolver-pagina.mjs <arquivo> <modificador-css>
import fs from "node:fs";
const [arq, mod] = process.argv.slice(2);
let s = fs.readFileSync(arq, "utf8");
const antes = s;
// (2) cabeçalho
const reHeader = /( *)<div className="stx-header">\s*<div>\s*<h1 className="stx-title">([^<]+)<\/h1>\s*<\/div>\s*<\/div>\n/;
const m = s.match(reHeader); if (!m) throw new Error("cabeçalho não encontrado");
const ind = m[1];
s = s.replace(reHeader, `${ind}{/* Precision UI (Fase 7 / Frente B): só o conteúdo da tela fica no escopo do design system; o tema é o mesmo do app. */}\n${ind}<PrecisionRoot theme={tema} fontClassName={archivo.variable} className="pxan-root pxan-${mod}">\n${ind}<PageHeader title="${m[2]}" />\n`);
// (3) fecha antes do último "        </div>\n      </div>\n\n      <AccountModal"
const reFim = /\n        <\/div>\n      <\/div>\n\n      <AccountModal/;
if (!reFim.test(s)) throw new Error("fim do content-wrapper não encontrado");
s = s.replace(reFim, `\n          </PrecisionRoot>\n        </div>\n      </div>\n\n      <AccountModal`);
// (4) abas da página
s = s.replace(/className=\{`stx-ind-tab \$\{visao === v\.key \? "active" : ""\}`\} onClick=/g, 'className={`stx-ind-tab ${visao === v.key ? "active" : ""}`} aria-pressed={visao === v.key} onClick=');
// (1) imports
const ultimoImport = [...s.matchAll(/^import [^;]+;\n/gm)].pop();
const pos = ultimoImport.index + ultimoImport[0].length;
s = s.slice(0, pos) + `import { PrecisionRoot, PageHeader } from "@/components/precision";\nimport { archivo } from "@/components/precision/fonts";\nimport "@/features/producao-real/analise.css";\n` + s.slice(pos);
if (s === antes) throw new Error("nada mudou");
fs.writeFileSync(arq, s, "utf8");
console.log("ok", arq);
