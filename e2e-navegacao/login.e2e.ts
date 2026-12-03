// Entra com cada perfil de teste pela tela de login (senha lida do arquivo local da Fase 0, nunca exibida) e guarda a sessão.
import fs from "node:fs";
import { test, expect, PERFIS, PASTA_AUTH, estadoDe, senhaDeTeste } from "./comum";

for (const perfil of PERFIS) {
  test(`login — ${perfil.id}`, async ({ page }) => {
    fs.mkdirSync(PASTA_AUTH, { recursive: true });
    await page.goto("/produtos");
    await page.getByPlaceholder("seu@email.com").fill(perfil.email);
    await page.getByPlaceholder("senha").fill(senhaDeTeste());
    await page.getByRole("button", { name: "Entrar" }).click();
    await expect(page.locator(".pxn-topo")).toBeVisible({ timeout: 60_000 });
    await page.context().storageState({ path: estadoDe(perfil.id) });
  });
}
