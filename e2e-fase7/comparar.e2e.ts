// ANTES (base) × DEPOIS (redesign): retratos da tela e do banco têm de ser IDÊNTICOS.
// Normalizações (todas de valores gerados pelo SERVIDOR/BANCO no instante da gravação, nunca de texto da interface):
//  1. data/hora do relógio real (ex.: "04/12/2026, 11:53:59" no Registro de atividade) → "<data-hora real>";
//  2. carimbos ISO com fração de segundo dentro de JSON gravado (ex.: snapshot do log de unificação) → "<instante>";
//  3. "assinatura" do plano de unificação (hash que inclui esses carimbos) → "<assinatura>";
//  4. uuids que NÃO existem no banco-semente (registros criados pelo próprio fluxo) → "<novo>". Uuids da semente continuam comparados.
// E2E_COMPARAR_A / E2E_COMPARAR_B escolhem as pastas (padrão antes × depois). E2E_SEMENTE: semente usada (vazia na Frente D).
import fs from "node:fs";
import path from "node:path";
import { test, expect, PASTA_RETRATOS, lerRetrato, recriarBanco, despejarBanco, uuidsDe } from "./comum";

const listar = (pasta: string): string[] => fs.readdirSync(pasta, { withFileTypes: true }).flatMap((d) =>
  d.isDirectory() ? listar(path.join(pasta, d.name)).map((f) => `${d.name}/${f}`) : [d.name]);
const A = process.env.E2E_COMPARAR_A || "antes";
const B = process.env.E2E_COMPARAR_B || "depois";
const nomes = listar(path.join(PASTA_RETRATOS, A)).filter((f) => f.endsWith(".json") && !/^(toque|alvos)/.test(f)).map((f) => f.replace(/\.json$/, ""))
  .filter((f) => !process.env.E2E_COMPARAR_FILTRO || f.startsWith(process.env.E2E_COMPARAR_FILTRO));
const hoje = new Date().toLocaleDateString("pt-BR", { timeZone: "America/Sao_Paulo" });
let semente = new Set<string>();
// O conjunto de uuids da semente é calculado uma vez e guardado (o Playwright reinicia o worker a cada falha e repetiria o beforeAll).
const CACHE = path.join(PASTA_RETRATOS, `semente-uuids-${process.env.E2E_SEMENTE || "vazia"}.txt`);
test.beforeAll(async () => {
  if (!fs.existsSync(CACHE)) { await recriarBanco(process.env.E2E_SEMENTE || undefined); fs.writeFileSync(CACHE, [...uuidsDe(despejarBanco())].join("\n")); }
  semente = new Set(fs.readFileSync(CACHE, "utf8").split("\n").filter(Boolean));
});
const norm = (x: unknown) => JSON.parse(JSON.stringify(x)
  .split(hoje + ", ").join("<hoje>, ").replace(/<hoje>, \d\d:\d\d(:\d\d)?/g, "<data-hora real>")
  .replace(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d+[-+]\d\d:\d\d/g, "<instante>")
  .replace(/(assinatura[\\"]*:[\\"]*)[0-9a-f]{32}/g, "$1<assinatura>")
  .replace(/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/g, (u) => (semente.has(u) ? u : "<novo>")));

// 5. chamadas: RPCs só de LEITURA (…_listar, …_resumo, …_simular, …_buscar, …_obter) são disparadas em paralelo e chegam em
//    ordem variável; elas são comparadas como multiconjunto. A SEQUÊNCIA de todas as demais chamadas (as que gravam) é comparada
//    na ordem exata, e o multiconjunto completo também.
const LEITURA = /\/rpc\/[a-z_]*_(listar|resumo|simular|buscar|obter)$/;
type Chamada = { u?: string };
function chamadas(x: unknown): unknown {
  if (!x || typeof x !== "object" || !Array.isArray((x as { chamadas?: unknown }).chamadas)) return x;
  const c = (x as { chamadas: Chamada[] }).chamadas;
  const txt = (y: unknown) => JSON.stringify(y);
  return { ...(x as object), chamadas: { todas: c.map(txt).sort(), ordemDasGravacoes: c.filter((y) => !LEITURA.test(y.u ?? "")).map(txt) } };
}

for (const nome of nomes) {
  test(`idêntico: ${nome}`, () => {
    expect(chamadas(norm(lerRetrato(nome, B)))).toEqual(chamadas(norm(lerRetrato(nome, A))));
  });
}
