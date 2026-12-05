// Cria (ou remove com "remover") o .env.development.local TEMPORÁRIO do worktree, apontando o app para o gateway LOCAL 54322.
// Segredo JWT local lido de precision-ui-fase0/e2e/.env.e2e.local (aleatório, só vale neste PC). Nunca toca .env de DEV/PROD.
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
const raiz = process.cwd();
const alvo = path.join(raiz, ".env.development.local");
if (process.argv[2] === "remover") { fs.rmSync(alvo, { force: true }); console.log("removido"); process.exit(0); }
const txt = fs.readFileSync("C:/dev/sittech-app/.worktrees/precision-ui-fase0/e2e/.env.e2e.local", "utf8");
const seg = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_JWT_SECRET=")).slice(15);
const b64u = (b) => Buffer.from(b).toString("base64url");
const jwt = (c) => { const h = b64u(JSON.stringify({ alg: "HS256", typ: "JWT" })); const p = b64u(JSON.stringify(c)); return `${h}.${p}.${crypto.createHmac("sha256", seg).update(`${h}.${p}`).digest("base64url")}`; };
const v = {
  NEXT_PUBLIC_SUPABASE_URL: "http://127.0.0.1:54322",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: jwt({ role: "anon", iss: "e2e-local", iat: 0, exp: 4102444800 }),
  SUPABASE_SERVICE_ROLE_KEY: jwt({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 }),
  OPENAI_API_KEY: "", NEXT_PUBLIC_VAPID_PUBLIC_KEY: "", VAPID_PRIVATE_KEY: "", PUSH_VAPID_SUBJECT: "", PUSH_WEBHOOK_SECRET: "",
  VERCEL_OIDC_TOKEN: "", RESEND_API_KEY: "", SMTP_HOST: "", SMTP_PASS: "",
  CRON_SECRET: "e2e-" + crypto.createHash("sha256").update(seg).digest("hex").slice(0, 24),
  RELATORIO_BASE_URL: "http://127.0.0.1:3103",
};
fs.writeFileSync(alvo, "# TEMPORÁRIO — Fase 9 refinos, ambiente LOCAL de testes (gateway 54322). Apagar ao final.\n" + Object.entries(v).map(([k, x]) => `${k}=${x}`).join("\n") + "\n", { mode: 0o600 });
console.log("ok (valores não exibidos)");
