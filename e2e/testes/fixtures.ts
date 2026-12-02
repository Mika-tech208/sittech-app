// Fixture base: bloqueia e registra QUALQUER requisição do navegador que saia da máquina, coleta erros de
// console/página e falha o teste se houver tentativa de acesso externo.
import { test as base, expect, type Page } from "@playwright/test";
import { estadoDe, type PerfilId } from "../ambiente/ambiente";

/** Relógio do NAVEGADOR fixo (terça 01/12/2026 10:30 em São Paulo), alinhado ao backup de 01/12 09:43. O servidor usa o relógio real. */
export const AGORA_E2E = new Date("2026-12-01T10:30:00-03:00");

type Extras = { externos: string[]; errosPagina: string[]; abrirComo: (perfil: PerfilId, url: string) => Promise<Page> };

export const test = base.extend<Extras>({
  externos: async ({}, usar) => { await usar([]); },
  errosPagina: async ({}, usar) => { await usar([]); },
  page: async ({ page, externos, errosPagina }, usar) => {
    await page.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
    page.on("pageerror", (e) => errosPagina.push(String(e.message)));
    await page.clock.setFixedTime(AGORA_E2E);
    await usar(page);
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
  abrirComo: async ({ browser, externos, errosPagina }, usar, testInfo) => {
    const abertos: Page[] = [];
    const u = testInfo.project.use;
    await usar(async (perfil, url) => {
      const ctx = await browser.newContext({
        storageState: estadoDe(perfil), baseURL: u.baseURL, viewport: u.viewport, locale: u.locale, timezoneId: u.timezoneId,
        serviceWorkers: u.serviceWorkers, userAgent: u.userAgent, deviceScaleFactor: u.deviceScaleFactor, hasTouch: u.hasTouch,
      });
      const p = await ctx.newPage();
      await p.route(/^(?!https?:\/\/(127\.0\.0\.1|localhost)[:/]|data:|blob:)/, (r) => { externos.push(r.request().url()); return r.abort(); });
      p.on("pageerror", (e) => errosPagina.push(String(e.message)));
      abertos.push(p);
      await p.clock.setFixedTime(AGORA_E2E);
      await p.goto(url);
      return p;
    });
    for (const p of abertos) await p.context().close();
    expect(externos, "requisições externas bloqueadas (deveria ser zero)").toEqual([]);
  },
});
export { expect };
