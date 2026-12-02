// Constantes e utilitários do ambiente LOCAL de testes de interface.
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";

export const GATEWAY = process.env.E2E_GATEWAY || "http://127.0.0.1:54321"; // E2E_GATEWAY: só para outro gateway LOCAL (ex.: 127.0.0.1:54322)

/** Perfis do banco anonimizado sittech_e2e (e-mails sintéticos). Permissões conferidas no banco em 01/12/2026. */
export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid", loginValido: true, descricao: "administrador" },
  { id: "supervisao_ausencias", email: "usuario1@e2e.invalid", loginValido: true, descricao: "usuário: ausências + apontamento + realizados + ocorrências" },
  { id: "supervisao_fechamento", email: "usuario2@e2e.invalid", loginValido: true, descricao: "usuário: fechamento + apontamento + realizados + ocorrências" },
  { id: "sem_permissao", email: "semperm@e2e.invalid", loginValido: true, descricao: "usuário ativo sem nenhuma permissão (sintético)" },
  { id: "inativo", email: "inativo@e2e.invalid", loginValido: false, descricao: "usuário inativo (sintético)" },
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];

export function lerEnvE2e(): Record<string, string> {
  const arq = path.join(__dirname, "..", ".env.e2e.local");
  return Object.fromEntries(fs.readFileSync(arq, "utf8").split(/\r?\n/).filter((l) => l.includes("=")).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1)]));
}
export const estadoDe = (perfil: PerfilId) => path.join(__dirname, "..", ".auth", `${perfil}.json`);

function jwtServico(): string {
  const { E2E_JWT_SECRET } = lerEnvE2e();
  const b = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const h = b({ alg: "HS256", typ: "JWT" }), p = b({ role: "service_role", iss: "e2e-local", iat: 0, exp: 4102444800 });
  return `${h}.${p}.${crypto.createHmac("sha256", E2E_JWT_SECRET).update(`${h}.${p}`).digest("base64url")}`;
}

// IMPORTANTE: em PROD (e na cópia) o service_role NÃO tem SELECT nas tabelas de negócio (revogado de propósito em
// 20260902111835_formalizar_seguranca_dev.sql). Por isso as conferências de persistência leem como o ADMIN de teste.
let tokenAdmin: { t: string; exp: number } | null = null;
export async function tokenDe(email: string): Promise<string> {
  const { E2E_SENHA_TESTE } = lerEnvE2e();
  const r = await fetch(`${GATEWAY}/auth/v1/token?grant_type=password`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ email, password: E2E_SENHA_TESTE }) });
  return (await r.json()).access_token as string;
}
async function tokenLeitura(): Promise<string> {
  if (!tokenAdmin || tokenAdmin.exp < Date.now()) tokenAdmin = { t: await tokenDe("admin1@e2e.invalid"), exp: Date.now() + 30 * 60_000 };
  return tokenAdmin.t;
}
export { jwtServico };

/** Consulta direta ao banco de testes (como o admin de teste) para conferir PERSISTÊNCIA — só leitura nos testes. */
export async function consultar<T = unknown>(caminho: string): Promise<T> {
  const t = await tokenLeitura();
  const r = await fetch(`${GATEWAY}/rest/v1/${caminho}`, { headers: { apikey: t, authorization: `Bearer ${t}`, accept: "application/json" } });
  if (!r.ok) throw new Error(`consulta ${caminho}: ${r.status} ${await r.text()}`);
  return r.json() as Promise<T>;
}
// V15 (preço de venda protegido): `authenticated` perde o SELECT das colunas de preço — inclusive para o admin, que
// passa a ler o preço pelas views. `select=*` nessas tabelas recebe 42501; para CONTAR linhas basta a chave.
const COLUNA_CONTAGEM: Record<string, string> = { produtos: "id", previsao_itens: "id", apontamentos_producao: "id" };
export async function contar(tabela: string, filtro = ""): Promise<number> {
  const t = await tokenLeitura();
  const r = await fetch(`${GATEWAY}/rest/v1/${tabela}?select=${COLUNA_CONTAGEM[tabela] ?? "*"}${filtro ? "&" + filtro : ""}`, { method: "HEAD", headers: { apikey: t, authorization: `Bearer ${t}`, prefer: "count=exact" } });
  return Number((r.headers.get("content-range") || "*/0").split("/")[1]);
}
export async function logGateway(): Promise<{ t: number; m: string; u: string; papel: string | null }[]> {
  return fetch(`${GATEWAY}/__log`).then((r) => r.json());
}
export async function limparLogGateway() { await fetch(`${GATEWAY}/__log/limpar`); }
export async function pushesRecebidos(): Promise<unknown[]> { return fetch(`${GATEWAY}/__push-log`).then((r) => r.json()); }
