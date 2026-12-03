// Utilitários dos testes da navegação global.
import fs from "node:fs";
import path from "node:path";
import { test as base, expect, type Browser, type Page } from "@playwright/test";

export const FASE0 = "C:\\dev\\sittech-app\\.worktrees\\precision-ui-fase0";
export const PASTA_AUTH = path.join(__dirname, ".auth");
export const PASTA_IMAGENS = process.env.E2E_PASTA_IMAGENS || path.join(FASE0, "docs", "precision-ui", "fase3", "imagens"); // integração: não sobrescrever as imagens das fases

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), alinhado ao banco anonimizado (mesmo da Fase 0). */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

export const PERFIS = [
  { id: "admin", email: "admin1@e2e.invalid", ref: "acesso-admin-desktop.json" },
  { id: "usuario1", email: "usuario1@e2e.invalid", ref: "acesso-supervisao-ausencias-desktop.json" },
  { id: "usuario2", email: "usuario2@e2e.invalid", ref: "acesso-supervisao-fechamento-desktop.json" },
  { id: "semperm", email: "semperm@e2e.invalid", ref: "acesso-sem-permissao-desktop.json" },
] as const;
export type PerfilId = (typeof PERFIS)[number]["id"];

export const estadoDe = (id: PerfilId) => path.join(PASTA_AUTH, `${id}.json`);

export function senhaDeTeste(): string {
  const txt = fs.readFileSync(path.join(FASE0, "e2e", ".env.e2e.local"), "utf8");
  const linha = txt.split(/\r?\n/).find((l) => l.startsWith("E2E_SENHA_TESTE="));
  if (!linha) throw new Error("E2E_SENHA_TESTE ausente");
  return linha.slice("E2E_SENHA_TESTE=".length);
}

/** Referência da Fase 0 (software ANTES da Precision UI): menu antigo e mapa rota→permitido/negado. */
export function referenciaAntes(id: PerfilId): { menu: string[]; acesso: Record<string, string> } {
  const p = PERFIS.find((x) => x.id === id)!;
  // Integração (03/12): E2E_REF_NAVEGACAO = pasta com rotas-<perfil>-desktop.json gravada contra a main atual SEM redesign
  // (suíte antiga). O mapa rota→permitido/negado é o mesmo formato; o menu antigo não entra nessa régua.
  const dirIntegracao = process.env.E2E_REF_NAVEGACAO;
  if (dirIntegracao) {
    const { acesso } = JSON.parse(fs.readFileSync(path.join(dirIntegracao, p.ref.replace(/^acesso-/, "rotas-")), "utf8"));
    return { menu: [], acesso };
  }
  return JSON.parse(fs.readFileSync(path.join(FASE0, "e2e", ".referencias", "navegacao-permissoes.e2e.ts", p.ref), "utf8"));
}

/**
 * Menu ESPERADO depois (por contexto) — derivado das permissões de cada perfil no banco de testes e das MESMAS
 * regras do menu antigo (ver src/components/shell/navegacao/__tests__/mapa.test.ts, que prova a equivalência
 * para todas as combinações de permissões).
 */
export const MENU_ESPERADO: Record<PerfilId, Record<string, string[]>> = {
  admin: {
    "Gestão e inteligência": ["Início", "Visão geral", "Produtividade", "Desvios", "Paradas", "Validação da previsão", "Funcionários (produção)", "Produtos", "Custos mensais", "Custo por hora", "Faturamento mensal", "Análise de faturamento", "Máquinas", "Funcionários", "Dados importados"],
    "Planejamento industrial": ["Previsão semanal", "Capacidade semanal", "Escala de Produção", "Relatórios", "Modo TV"],
    "Operação": ["Apontamento", "Apontamentos realizados", "Faltas e Ausências"],
    "Administração": ["Usuários", "Importar dados"],
  },
  usuario1: {
    "Gestão e inteligência": ["Início", "Dados importados"],
    "Operação": ["Apontamento", "Apontamentos realizados", "Faltas e Ausências"],
  },
  usuario2: {
    "Gestão e inteligência": ["Início", "Dados importados"],
    "Operação": ["Apontamento", "Apontamentos realizados"],
  },
  semperm: {
    "Gestão e inteligência": ["Início"],
  },
};

export const ROTAS_PROTEGIDAS = [
  "/produtos", "/maquinas", "/custo-hora", "/previsao", "/capacidade", "/escala-producao", "/relatorios",
  "/producao-real", "/producao-real/apontamentos", "/producao-real/visao-geral", "/producao-real/indicadores",
  "/producao-real/funcionarios", "/producao-real/desvios", "/producao-real/paradas", "/producao-real/validacao-previsao",
  "/producao-real/ausencias",
];

type Extras = { externos: string[]; abrirComo: (perfil: PerfilId, url: string) => Promise<Page> };

async function prepararPagina(p: Page, externos: string[]) {
  await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
  await p.clock.setFixedTime(AGORA_E2E);
}

export const test = base.extend<Extras>({
  externos: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos }, usar) => {
    await prepararPagina(page, externos);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
  abrirComo: async ({ browser, externos }, usar, testInfo) => {
    const abertos: Page[] = [];
    const u = testInfo.project.use;
    await usar(async (perfil, url) => {
      const ctx = await (browser as Browser).newContext({
        storageState: estadoDe(perfil), baseURL: u.baseURL, viewport: u.viewport, locale: u.locale, timezoneId: u.timezoneId,
        serviceWorkers: u.serviceWorkers, hasTouch: u.hasTouch, deviceScaleFactor: u.deviceScaleFactor,
      });
      const p = await ctx.newPage();
      await prepararPagina(p, externos);
      abertos.push(p);
      await p.goto(url);
      await esperarShell(p);
      return p;
    });
    for (const p of abertos) await p.context().close();
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };

/** Espera a moldura nova (barra superior) e o fim dos "Carregando…" da página. */
export async function esperarShell(p: Page) {
  await p.locator(".pxn-topo").waitFor({ timeout: 60_000 });
  await p.waitForFunction(() => !/Carregando/.test(document.body.innerText), undefined, { timeout: 30_000 }).catch(() => {});
}

export async function esperarPagina(p: Page) {
  await p.waitForLoadState("load");
  await p.waitForFunction(() => !/Carregando/.test(document.body.innerText), undefined, { timeout: 30_000 }).catch(() => {});
  await p.waitForTimeout(1200);
}
