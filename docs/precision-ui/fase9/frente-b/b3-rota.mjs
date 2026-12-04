// B3: chama a ROTA real GET /api/escala/wip do app local (127.0.0.1:3101) com o token de cada perfil. Só contagens.
import crypto from "node:crypto"; import fs from "node:fs";
const [arqEnv, rotulo] = process.argv.slice(2);
const env = Object.fromEntries(fs.readFileSync(arqEnv, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const b64u = (b) => Buffer.from(b).toString("base64url");
const jwt = (c) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const p = b64u(JSON.stringify(c)); return `${h}.${p}.${crypto.createHmac("sha256", env.E2E_JWT_SECRET).update(`${h}.${p}`).digest("base64url")}`; };
const ANON = jwt({ role: "anon", iss: "e2e-local", iat: 0, exp: 4102444800 });
const SERVICE = jwt({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 });
const perfis = ["admin1", "previsao-integ", "capacidade-integ", "semperm", "usuario2"];
const us = await (await fetch(`http://127.0.0.1:54323/rest/v1/usuarios?select=auth_user_id,email&email=in.(${perfis.map((p) => `"${p}@e2e.invalid"`).join(",")})`, { headers: { authorization: `Bearer ${SERVICE}`, apikey: ANON } })).json();
for (const p of perfis) {
  const id = us.find((u) => u.email.startsWith(p + "@"))?.auth_user_id;
  const t = jwt({ sub: id, role: "authenticated", aud: "authenticated", email: `${p}@e2e.invalid`, iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600 });
  const r = await fetch("http://127.0.0.1:3101/api/escala/wip", { headers: { authorization: `Bearer ${t}` } });
  const j = await r.json().catch(() => ({}));
  const chaves = Object.keys(j).sort().join(",");
  console.log([rotulo, p, r.status, "modoWip=" + j.modoWip, "itens=" + (Array.isArray(j.itens) ? j.itens.length : Array.isArray(j.controles) ? j.controles.length : "-"), "chaves=" + chaves].join("\t"));
}
