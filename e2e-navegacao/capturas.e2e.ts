// Capturas reais (banco anonimizado) da navegação global para docs/precision-ui/fase3/imagens (worktree precision-ui-fase0).
import fs from "node:fs";
import path from "node:path";
import { test, PASTA_IMAGENS, estadoDe, AGORA_E2E, esperarShell, esperarPagina, type PerfilId } from "./comum";

type Cap = { nome: string; perfil: PerfilId; url: string; w: number; h: number; tema: "light" | "dark"; inteira?: boolean; gaveta?: boolean; aba?: string; menuUsuario?: boolean };

const CAPTURAS: Cap[] = [
  { nome: "01-visao-geral-1920-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 1920, h: 1080, tema: "light" },
  { nome: "02-visao-geral-1920-escuro", perfil: "admin", url: "/producao-real/visao-geral", w: 1920, h: 1080, tema: "dark" },
  { nome: "03-visao-geral-1366-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 1366, h: 768, tema: "light" },
  { nome: "04-visao-geral-1366-escuro", perfil: "admin", url: "/producao-real/visao-geral", w: 1366, h: 768, tema: "dark" },
  { nome: "05-visao-geral-1920-pagina-inteira-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 1920, h: 1080, tema: "light", inteira: true },
  { nome: "06-contexto-gestao-produtos-1920-claro", perfil: "admin", url: "/produtos", w: 1920, h: 1080, tema: "light" },
  { nome: "07-contexto-planejamento-previsao-1920-claro", perfil: "admin", url: "/previsao", w: 1920, h: 1080, tema: "light" },
  { nome: "08-contexto-operacao-apontamento-1920-claro", perfil: "admin", url: "/producao-real", w: 1920, h: 1080, tema: "light" },
  { nome: "09-contexto-planejamento-escala-1366-escuro", perfil: "admin", url: "/escala-producao", w: 1366, h: 768, tema: "dark" },
  { nome: "10-tablet-768-menu-aberto-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 768, h: 1024, tema: "light", gaveta: true },
  { nome: "11-tablet-768-visao-geral-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 768, h: 1024, tema: "light" },
  { nome: "12-smartphone-390-menu-aberto-escuro", perfil: "admin", url: "/producao-real/visao-geral", w: 390, h: 844, tema: "dark", gaveta: true },
  { nome: "13-smartphone-390-menu-aberto-planejamento-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 390, h: 844, tema: "light", gaveta: true, aba: "Planejamento" },
  { nome: "14-smartphone-390-apontamento-claro", perfil: "usuario1", url: "/producao-real", w: 390, h: 844, tema: "light" },
  { nome: "15-perfil-admin-menu-usuario-1366-claro", perfil: "admin", url: "/producao-real/visao-geral", w: 1366, h: 768, tema: "light", menuUsuario: true },
  { nome: "16-perfil-usuario1-ausencias-1366-claro", perfil: "usuario1", url: "/producao-real/ausencias", w: 1366, h: 768, tema: "light" },
  { nome: "17-perfil-usuario1-gestao-1366-claro", perfil: "usuario1", url: "/?aba=prDadosImportados", w: 1366, h: 768, tema: "light" },
  { nome: "18-perfil-semperm-inicio-1366-claro", perfil: "semperm", url: "/", w: 1366, h: 768, tema: "light" },
  { nome: "19-perfil-semperm-acesso-restrito-1366-escuro", perfil: "semperm", url: "/previsao", w: 1366, h: 768, tema: "dark" },
  { nome: "20-tela-antiga-produtos-pagina-inteira-claro", perfil: "admin", url: "/produtos", w: 1920, h: 1080, tema: "light", inteira: true },
  { nome: "21-tela-antiga-previsao-pagina-inteira-escuro", perfil: "admin", url: "/previsao", w: 1920, h: 1080, tema: "dark", inteira: true },
  { nome: "22-menu-recolhido-1366-claro", perfil: "admin", url: "/capacidade", w: 1366, h: 768, tema: "light" },
];

test("capturas da navegação global", async ({ browser }) => {
  test.setTimeout(900_000);
  fs.mkdirSync(PASTA_IMAGENS, { recursive: true });
  for (const c of CAPTURAS) {
    const recolhido = c.nome.includes("recolhido");
    const ctx = await browser.newContext({
      storageState: estadoDe(c.perfil), baseURL: process.env.E2E_BASE || "http://127.0.0.1:3102", viewport: { width: c.w, height: c.h },
      locale: "pt-BR", timezoneId: "America/Sao_Paulo", serviceWorkers: "block", hasTouch: c.w < 1024,
    });
    await ctx.addInitScript(([tema, rec]) => {
      try { localStorage.setItem("sittech-theme", tema as string); localStorage.setItem("sittech_sidebar_recolhida", rec ? "1" : "0"); } catch { /* */ }
    }, [c.tema, recolhido] as const);
    const p = await ctx.newPage();
    await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => r.abort());
    await p.clock.setFixedTime(AGORA_E2E);
    await p.goto(c.url);
    await esperarShell(p);
    await esperarPagina(p);
    await p.addStyleTag({ content: "nextjs-portal{display:none!important}" }); // indicador do Next dev (não existe em produção)
    await p.waitForTimeout(1500);
    if (c.gaveta) {
      await p.getByRole("button", { name: "Abrir menu" }).click();
      if (c.aba) await p.locator(".pxn-cx-aba", { hasText: c.aba }).click();
      await p.waitForTimeout(300);
    }
    if (c.menuUsuario) { await p.locator(".pxn-usuario-btn").click(); await p.waitForTimeout(200); }
    await p.mouse.move(c.w - 2, c.h - 2);
    await p.screenshot({ path: path.join(PASTA_IMAGENS, `${c.nome}.png`), fullPage: !!c.inteira });
    await ctx.close();
  }
});
