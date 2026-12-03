// Gateway LOCAL que imita a borda do Supabase para os testes de interface (Fase 1, Frente B).
// - /rest/v1/*    -> PostgREST local (WSL, 127.0.0.1:54331) sobre o banco ANONIMIZADO sittech_e2e
// - /auth/v1/*    -> login simulado (JWT HS256 assinado com segredo local); só usuários do sittech_e2e (@e2e.invalid)
// - /storage/v1/* -> armazenamento em memória (fotos de produto)
// - /__push/*     -> sorvedouro de notificações push (nada sai da máquina); /__push-log lista o que chegou
// - /__log        -> lista de requisições recebidas (para os testes verificarem persistência/efeitos)
// Escuta SÓ em 127.0.0.1. Sem dependências. Nunca encaminha para fora da máquina.
import http from "node:http";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const PORTA = Number(process.env.GW_PORTA || 54321);
// PGRST_HOST: quando o PostgREST do WSL não responde em 127.0.0.1 do Windows, use o IP do WSL (só endereço local da máquina).
const PGRST = { host: process.env.PGRST_HOST || "127.0.0.1", port: Number(process.env.PGRST_PORTA || 54331) };
const ARQ = process.env.E2E_ENV_ARQUIVO || path.join(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", ".env.e2e.local");
const env = Object.fromEntries(fs.readFileSync(ARQ, "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
const SEGREDO = env.E2E_JWT_SECRET;
const SENHA = env.E2E_SENHA_TESTE;
if (!SEGREDO || !SENHA) throw new Error("E2E_JWT_SECRET/E2E_SENHA_TESTE ausentes em " + ARQ);

const b64u = (b) => Buffer.from(b).toString("base64url");
export function assinar(claims) {
  const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const p = b64u(JSON.stringify(claims));
  return `${h}.${p}.${crypto.createHmac("sha256", SEGREDO).update(`${h}.${p}`).digest("base64url")}`;
}
function verificar(token) {
  const [h, p, s] = String(token || "").split(".");
  if (!s || crypto.createHmac("sha256", SEGREDO).update(`${h}.${p}`).digest("base64url") !== s) return null;
  const c = JSON.parse(Buffer.from(p, "base64url").toString());
  return c.exp && c.exp * 1000 < Date.now() ? null : c;
}
const SERVICE = assinar({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 });

const log = [];
const pushes = [];
const arquivos = new Map();
const refresh = new Map();
const senhas = new Map(); // senha trocada durante o teste (memória)

function pg(method, p, body, token = SERVICE) {
  return new Promise((ok, erro) => {
    const r = http.request({ ...PGRST, path: p, method, headers: { authorization: `Bearer ${token}`, "content-type": "application/json", accept: "application/json" } }, (res) => {
      let d = ""; res.on("data", (c) => (d += c)); res.on("end", () => ok({ status: res.statusCode, json: d ? JSON.parse(d) : null }));
    });
    r.on("error", erro); if (body) r.write(JSON.stringify(body)); r.end();
  });
}
async function usuarioPorEmail(email) {
  const { json } = await pg("GET", `/usuarios?select=auth_user_id,email,papel,ativo&email=eq.${encodeURIComponent(email)}`);
  return json?.[0] || null;
}
async function usuarioPorId(id) {
  const { json } = await pg("GET", `/usuarios?select=auth_user_id,email,papel,ativo&auth_user_id=eq.${id}`);
  return json?.[0] || null;
}
function sessao(u) {
  const agora = Math.floor(Date.now() / 1000);
  const user = { id: u.auth_user_id, aud: "authenticated", role: "authenticated", email: u.email, app_metadata: { provider: "email" }, user_metadata: {}, created_at: "2026-01-01T00:00:00Z" };
  const access_token = assinar({ sub: u.auth_user_id, role: "authenticated", aud: "authenticated", email: u.email, iat: agora, exp: agora + 3600 });
  const rt = crypto.randomBytes(16).toString("hex"); refresh.set(rt, u.auth_user_id);
  return { access_token, token_type: "bearer", expires_in: 3600, expires_at: agora + 3600, refresh_token: rt, user };
}
const ORIGENS = new Set(["http://127.0.0.1:3100", "http://localhost:3100", "http://127.0.0.1:3101", "http://127.0.0.1:3102", "http://127.0.0.1:3103", "http://127.0.0.1:3104"]); // só servidores locais de DEV
// Origem CORS POR REQUISIÇÃO (correção 03/12): antes ficava numa variável global (origemAtual) e chamadas concorrentes
// (navegador com Origin × servidor Next sem Origin, ex. processamento da Escala após gravar a semana) trocavam o cabeçalho
// uma da outra => net::ERR_FAILED no navegador. Agora cada resposta usa a origem da SUA requisição (guardada no `res`).
const ORIGEM_PADRAO = "http://127.0.0.1:3100";
const origemDe = (req) => req.headers.origin || ORIGEM_PADRAO;
const corsDe = (res) => res.origemCors || ORIGEM_PADRAO;
const json = (res, status, obj) => { res.writeHead(status, { "content-type": "application/json", "access-control-allow-origin": corsDe(res), vary: "origin" }); res.end(obj === undefined ? "" : JSON.stringify(obj)); };
const lerCorpo = (req) => new Promise((ok) => { const c = []; req.on("data", (x) => c.push(x)); req.on("end", () => ok(Buffer.concat(c))); });

async function auth(req, res, rota) {
  const corpo = (await lerCorpo(req)).toString();
  const dados = corpo ? (() => { try { return JSON.parse(corpo); } catch { return {}; } })() : {};
  const url = new URL(req.url, "http://x");
  if (rota === "/token" && url.searchParams.get("grant_type") === "password") {
    const u = await usuarioPorEmail(String(dados.email || "").toLowerCase());
    const senhaOk = u && (senhas.get(u.auth_user_id) ?? SENHA) === dados.password;
    if (!u || !senhaOk) return json(res, 400, { error: "invalid_grant", error_description: "Invalid login credentials", code: "invalid_credentials", msg: "Invalid login credentials" });
    return json(res, 200, sessao(u));
  }
  if (rota === "/token" && url.searchParams.get("grant_type") === "refresh_token") {
    const id = refresh.get(dados.refresh_token); const u = id && (await usuarioPorId(id));
    return u ? json(res, 200, sessao(u)) : json(res, 400, { error: "invalid_grant", msg: "Invalid Refresh Token" });
  }
  const c = verificar((req.headers.authorization || "").replace(/^Bearer /i, ""));
  if (rota === "/user" && req.method === "GET") {
    if (!c?.sub) return json(res, 401, { msg: "invalid JWT" });
    return json(res, 200, { id: c.sub, aud: "authenticated", role: "authenticated", email: c.email, app_metadata: { provider: "email" }, user_metadata: {} });
  }
  if (rota === "/user" && req.method === "PUT") {
    if (!c?.sub) return json(res, 401, { msg: "invalid JWT" });
    if (dados.password) senhas.set(c.sub, dados.password);
    return json(res, 200, { id: c.sub, aud: "authenticated", role: "authenticated", email: c.email });
  }
  if (rota === "/logout") return json(res, 204);
  if (rota.startsWith("/admin/users")) return json(res, 501, { msg: "admin de usuários não emulado no ambiente local" });
  return json(res, 404, { msg: "rota de auth não emulada: " + rota });
}

async function storage(req, res, rota) {
  const corpo = await lerCorpo(req);
  const mSign = rota.match(/^\/object\/sign\/([^/]+)$/);
  if (mSign && req.method === "POST") {
    const d = JSON.parse(corpo.toString() || "{}");
    return json(res, 200, (d.paths || []).map((p) => ({ path: p, signedURL: arquivos.has(`${mSign[1]}/${p}`) ? `/object/public/${mSign[1]}/${p}` : null, error: arquivos.has(`${mSign[1]}/${p}`) ? null : "not found" })));
  }
  const mObj = rota.match(/^\/object\/(?:public\/)?(.+)$/);
  if (mObj && (req.method === "POST" || req.method === "PUT")) { arquivos.set(mObj[1], { tipo: req.headers["content-type"], dados: corpo }); return json(res, 200, { Key: mObj[1] }); }
  if (mObj && req.method === "GET") { const a = arquivos.get(mObj[1]); if (!a) return json(res, 404, { message: "not found" }); res.writeHead(200, { "content-type": a.tipo || "application/octet-stream" }); return res.end(a.dados); }
  return json(res, 404, { message: "storage local: rota não emulada" });
}

http.createServer(async (req, res) => {
  try {
    // Só o app local (porta 3100) e chamadas sem Origin (testes/servidor Next) são aceitos; Host precisa ser o próprio gateway.
    const origem = req.headers.origin;
    if ((origem && !ORIGENS.has(origem)) || !new RegExp(`^(127\.0\.0\.1|localhost):${PORTA}$`).test(req.headers.host || "")) { res.writeHead(403); return res.end(); }
    res.origemCors = origemDe(req);
    if (req.method === "OPTIONS") { res.writeHead(204, { "access-control-allow-origin": res.origemCors, "access-control-allow-headers": "*", "access-control-allow-methods": "*", vary: "origin" }); return res.end(); }
    log.push({ t: Date.now(), m: req.method, u: req.url.split("?")[0], papel: (verificar((req.headers.authorization || "").replace(/^Bearer /i, "")) || {}).role || null });
    if (log.length > 5000) log.shift();
    if (req.url === "/__log") return json(res, 200, log);
    if (req.url === "/__log/limpar") { log.length = 0; pushes.length = 0; return json(res, 200, { ok: true }); }
    if (req.url === "/__push-log") return json(res, 200, pushes);
    if (req.url.startsWith("/__push/")) { const b = await lerCorpo(req); pushes.push({ t: Date.now(), destino: req.url, bytes: b.length, ttl: req.headers.ttl || null }); res.writeHead(201); return res.end(); }
    if (req.url === "/__saude") { const r = await pg("GET", "/"); return json(res, r.status < 500 ? 200 : 502, { postgrest: r.status }); }
    if (req.url.startsWith("/auth/v1")) return await auth(req, res, req.url.slice(8).split("?")[0]);
    if (req.url.startsWith("/storage/v1")) return await storage(req, res, req.url.slice(11).split("?")[0]);
    if (req.url.startsWith("/rest/v1")) {
      const p = http.request({ ...PGRST, path: req.url.slice(8) || "/", method: req.method, headers: { ...req.headers, host: `${PGRST.host}:${PGRST.port}` } }, (r) => { res.writeHead(r.statusCode, { ...r.headers, "access-control-allow-origin": res.origemCors, vary: "origin" }); r.pipe(res); });
      p.on("error", (e) => json(res, 502, { message: "postgrest local indisponível: " + e.message }));
      return req.pipe(p);
    }
    if (req.url.startsWith("/realtime/v1")) return json(res, 503, { message: "realtime não emulado" });
    return json(res, 404, { message: "gateway local: rota desconhecida" });
  } catch (e) { json(res, 500, { message: String(e?.message || e) }); }
}).listen(PORTA, "127.0.0.1", () => console.log(`gateway e2e em http://127.0.0.1:${PORTA}`));
