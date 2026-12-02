// Gera (uma vez) os segredos LOCAIS do ambiente de testes de interface e o .env.development.local do worktree,
// que aponta o app para o gateway local (127.0.0.1:54321) e ANULA integrações externas (IA, push, Vercel).
// Nada aqui é segredo de produção: o segredo JWT e a senha de teste são aleatórios e só valem neste PC.
// Arquivos gerados (ignorados pelo git via ".env*"): e2e/.env.e2e.local, .env.development.local, e2e/.local/postgrest.conf
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";

const raiz = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, "$1")), "..", "..");
const arqE2e = path.join(raiz, "e2e", ".env.e2e.local");
let e2e = {};
if (fs.existsSync(arqE2e)) e2e = Object.fromEntries(fs.readFileSync(arqE2e, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
e2e.E2E_JWT_SECRET ||= crypto.randomBytes(48).toString("base64url");
e2e.E2E_SENHA_TESTE ||= "e2e-" + crypto.randomBytes(12).toString("base64url");
fs.writeFileSync(arqE2e, Object.entries(e2e).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });

const b64u = (b) => Buffer.from(b).toString("base64url");
const jwt = (claims) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const p = b64u(JSON.stringify(claims)); return `${h}.${p}.${crypto.createHmac("sha256", e2e.E2E_JWT_SECRET).update(`${h}.${p}`).digest("base64url")}`; };

// Toda variável que existe no .env.local (DEV) é sobrescrita aqui — .env.development.local tem prioridade no `next dev`.
const devLocal = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54321",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt({ role: "anon", iss: "e2e-local", iat: 0, exp: 4102444800 }),
  SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 }),
  OPENAI_API_KEY: "",
  NEXT_PUBLIC_VAPID_PUBLIC_KEY: "",
  VAPID_PRIVATE_KEY: "",
  PUSH_VAPID_SUBJECT: "",
  PUSH_WEBHOOK_SECRET: "",
  VERCEL_OIDC_TOKEN: "",
  CRON_SECRET: "e2e-" + crypto.createHash("sha256").update(e2e.E2E_JWT_SECRET).digest("hex").slice(0, 24),
  RELATORIO_BASE_URL: "http://localhost:3100",
};
fs.writeFileSync(path.join(raiz, ".env.development.local"), "# GERADO por e2e/ambiente/preparar.mjs — ambiente LOCAL de testes (nunca DEV/PROD)\n" + Object.entries(devLocal).map(([k, v]) => `${k}=${v}`).join("\n") + "\n", { mode: 0o600 });

fs.mkdirSync(path.join(raiz, "e2e", ".local"), { recursive: true });
fs.writeFileSync(path.join(raiz, "e2e", ".local", "postgrest.conf"), [
  'db-uri = "postgres://authenticator@/sittech_e2e?host=/tmp&port=55432"',
  'db-schemas = "public"',
  'db-anon-role = "anon"',
  'db-pool = 10',
  `jwt-secret = "${e2e.E2E_JWT_SECRET}"`,
  'server-host = "127.0.0.1"',
  'server-port = 54331',
  'log-level = "warn"',
  "",
].join("\n"), { mode: 0o600 });
console.log("ok: segredos locais prontos (valores não exibidos)");
