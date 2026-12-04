// Entra com cada perfil pela tela de login (senha lida do arquivo local da Fase 0, nunca exibida) e guarda a sessão.
import fs from "node:fs";
import { test, expect } from "@playwright/test";
import { PERFIS, PASTA_AUTH, estadoDe, senhaDeTeste, AGORA_E2E } from "./comum";

for (const perfil of PERFIS) {
  test(`login — ${perfil.id}`, async ({ page }) => {
    fs.mkdirSync(PASTA_AUTH, { recursive: true });
    await page.clock.setFixedTime(AGORA_E2E);
    await page.goto("/producao-real/desvios");
    await page.getByPlaceholder("seu@email.com").fill(perfil.email);
    await page.getByPlaceholder("senha").fill(senhaDeTeste());
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.getByPlaceholder("senha")).toHaveCount(0, { timeout: 120_000 });
    await expect(page.locator(".pxn-topo, .stx-sidebar").first()).toBeVisible({ timeout: 120_000 });
    await page.context().storageState({ path: estadoDe(perfil.id) });
  });
}
