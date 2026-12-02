// Antes de qualquer teste: prova que o ambiente é o LOCAL (nunca DEV/PROD) e faz login de cada perfil,
// guardando a sessão em e2e/.auth/<perfil>.json (ignorado pelo git).
import { chromium, type FullConfig } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";
import { PERFIS, lerEnvE2e, GATEWAY } from "./ambiente";
import { execFileSync } from "node:child_process";

export default async function globalSetup(config: FullConfig) {
  const base = config.projects[0].use.baseURL as string;
  if (!/^http:\/\/(127\.0\.0\.1|localhost):/.test(base)) throw new Error("TRAVA: baseURL não é local: " + base);
  const saude = await fetch(`${GATEWAY}/__saude`).then((r) => r.json()).catch(() => null);
  if (!saude || saude.postgrest !== 200) throw new Error("Gateway/PostgREST local fora do ar. Rode e2e/ambiente/subir.ps1");

  // O app precisa estar apontado para o gateway local: o .env.development.local gerado é a fonte.
  const envDev = fs.readFileSync(path.join(__dirname, "..", "..", ".env.development.local"), "utf8");
  if (!envDev.includes(`NEXT_PUBLIC_SUPABASE_URL=${GATEWAY}`)) throw new Error("TRAVA: .env.development.local não aponta para o gateway local");

  // Banco de testes SEMPRE recriado (cópia anonimizada) antes da rodada: resultados reproduzíveis e independentes de rodadas anteriores.
  if (!process.env.E2E_SEM_RESET) {
    execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "bash", "/mnt/c/dev/pg-isolado-fase0/e2e/criar-e2e.sh"], { stdio: "ignore", timeout: 600_000 });
    // Opcional: SQL extra aplicado ao banco de testes recriado (ex.: validar uma etapa de segurança contra a aplicação real).
    for (const arq of (process.env.E2E_SQL_EXTRA || "").split(";").filter(Boolean)) {
      execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-q", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e", "-1", "-v", "ON_ERROR_STOP=1", "-f", arq], { stdio: "ignore" });
      execFileSync("wsl.exe", ["-d", "Ubuntu-24.04", "--", "psql", "-X", "-q", "-h", "/tmp", "-p", "55432", "-U", "postgres", "-d", "sittech_e2e", "-c", "notify pgrst, 'reload schema'"], { stdio: "ignore" });
    }
    let pronto = false;
    for (let i = 0; i < 30 && !pronto; i++) { // o PostgREST recarrega o mapa de tabelas em alguns segundos
      const s2 = await fetch(`${GATEWAY}/__saude`).then((r) => r.json()).catch(() => null);
      pronto = s2?.postgrest === 200;
      if (!pronto) await new Promise((r) => setTimeout(r, 1000));
    }
    if (!pronto) throw new Error("PostgREST não voltou após recriar o banco");
  }
  const { E2E_SENHA_TESTE } = lerEnvE2e();
  fs.mkdirSync(path.join(__dirname, "..", ".auth"), { recursive: true });
  const navegador = await chromium.launch();
  for (const perfil of PERFIS.filter((p) => p.loginValido)) {
    const ctx = await navegador.newContext({ baseURL: base });
    const page = await ctx.newPage();
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/])/, (r) => r.abort());
    await page.goto("/");
    await page.getByPlaceholder("seu@email.com").fill(perfil.email);
    await page.getByPlaceholder("senha").fill(E2E_SENHA_TESTE);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.getByPlaceholder("senha").waitFor({ state: "detached", timeout: 30_000 });
    await ctx.storageState({ path: path.join(__dirname, "..", ".auth", `${perfil.id}.json`) });
    await ctx.close();
  }
  await navegador.close();
}
