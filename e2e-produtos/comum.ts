// Utilitários dos testes da tela de Produtos (Fase 4).
import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Page } from "@playwright/test";

export const FASE0 = "C:/dev/sittech-app/.worktrees/precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_REF = path.join(__dirname, "referencia");
export const PASTA_IMAGENS = path.join(FASE0, "docs", "precision-ui", "fase4", "imagens");
export const GATEWAY = "http://127.0.0.1:54323";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), o mesmo das Fases 0–3. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid" },
  { id: "produtos", email: "produtos@e2e.invalid" }, // sintético: só a permissão "produtos" (sem Financeiro)
  { id: "usuario1", email: "usuario1@e2e.invalid" }, // sem a permissão "produtos"
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];
export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

type Extras = { externos: string[] };
export const test = base.extend<Extras>({
  externos: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos }, usar) => {
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
    await page.clock.setFixedTime(AGORA_E2E);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };

/**
 * Linha da lista normalizada — o MESMO formato extraído da tela antiga (antes) e da nova (depois).
 * `fluxo`: produto comum = o texto antigo "Operação (M1:… M2:… · máquinas) → …"; produto único = uma linha por rota
 * ("ROTA 1 — Convencional: Op (máquinas) → … · custo R$ … · margem …%") + a nota "O sistema escolhe…".
 * `custo`/`margem`/`lucro`: texto exibido (uma entrada por rota no produto único). `tom*`: a cor devolvida por corPorMargemPct/corPorLucroHora
 * (var(--danger|--warning|--accent)) ou "" quando sem destaque.
 */
export interface LinhaNorm {
  nome: string; ref: string; pausado: boolean; foto: boolean; fluxo: string[];
  valor: string; custo: string[]; margem: string[]; lucro: string[]; tomMargem: string[]; tomLucro: string[];
}

/** Extrai a lista da tela ANTIGA (stx-prod-table-row). */
export async function extrairAntes(page: Page): Promise<LinhaNorm[]> {
  return page.locator(".stx-prod-table-row").evaluateAll((linhas) => linhas.map((l) => {
    const tom = (el: Element | null) => (el?.getAttribute("style")?.match(/var\(--(danger|warning|accent)\)/)?.[0] ?? "");
    const nomeEl = l.querySelector(".stx-prod-nome")!;
    const refs = [...nomeEl.querySelectorAll(".stx-prod-ref")].map((s) => s.textContent || "");
    const ref = refs.find((r) => r !== "· pausado") ?? "";
    const nome = (nomeEl.childNodes[0]?.textContent || "").trim();
    const rotas = l.querySelector('[data-testid="rotas-do-produto"]');
    const fluxo = rotas
      ? [...rotas.querySelectorAll("p")].map((p) => (p.textContent || "").trim())
      : [(l.querySelector(".stx-prod-fluxo")?.textContent || "").trim()];
    const nums = [...l.children].filter((c) => c.classList.contains("num"));
    const porRota = (c: Element) => [...c.children].map((s) => (s.children[1]?.textContent || "").trim());
    const tomPorRota = (c: Element) => [...c.children].map((s) => tom(s.children[1]));
    const canon = !!nums[1]?.getAttribute("data-testid");
    return {
      nome, ref, pausado: l.hasAttribute("data-pausado"), foto: !l.querySelector('[data-testid="sem-imagem"]'), fluxo,
      valor: (nums[0]?.textContent || "").trim(),
      custo: canon ? porRota(nums[1]) : [(nums[1]?.textContent || "").trim()],
      margem: canon ? porRota(nums[2]) : [(nums[2]?.textContent || "").trim()],
      lucro: canon ? porRota(nums[3]) : [(nums[3]?.textContent || "").trim()],
      tomMargem: canon ? tomPorRota(nums[2]) : [tom(nums[2])],
      tomLucro: canon ? tomPorRota(nums[3]) : [tom(nums[3])],
    };
  }));
}

export async function abrirProdutos(page: Page) {
  await page.goto("/produtos");
  await expect(page.getByRole("heading", { name: "Produtos", level: 1 })).toBeVisible({ timeout: 90_000 });
}

export async function lerGatewayLog(): Promise<{ method: string; url: string; body?: unknown }[]> {
  const r = await fetch(`${GATEWAY}/__log`);
  return r.ok ? r.json() : [];
}

export type Captura = { nome: string; perfil: PerfilId; w: number; h: number; tema: "light" | "dark"; inteira?: boolean; antes?: (p: Page) => Promise<void> };

/** Abre /produtos num contexto novo (tema e tamanho dados), executa `antes` e grava a imagem em fase4/imagens. */
export async function capturar(browser: import("@playwright/test").Browser, c: Captura) {
  fs.mkdirSync(PASTA_IMAGENS, { recursive: true });
  const ctx = await browser.newContext({
    storageState: estadoDe(c.perfil), baseURL: "http://127.0.0.1:3101", viewport: { width: c.w, height: c.h },
    locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: c.w < 1024,
  });
  await ctx.addInitScript(([tema]) => { try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", "0"); } catch { /* */ } }, [c.tema] as const);
  const p = await ctx.newPage();
  await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
  await p.clock.setFixedTime(AGORA_E2E);
  await abrirProdutos(p);
  await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
  await p.waitForTimeout(1200);
  if (c.antes) await c.antes(p);
  await p.mouse.move(c.w - 2, c.h - 2);
  await p.waitForTimeout(300);
  await p.screenshot({ path: path.join(PASTA_IMAGENS, `${c.nome}.png`), fullPage: !!c.inteira });
  await ctx.close();
}
