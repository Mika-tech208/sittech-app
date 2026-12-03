// Fase 5b (refino da Capacidade): grava a RÉGUA "integração 988cc99" (código sem o refino) no formato de extrairDepois:
// estado por semana para cada perfil, modo privado e nome acessível das réguas. Roda UMA vez, antes do refino.
// Saída: E2E_PASTA_REF (fora do git). Nunca é regravada automaticamente pelos testes do DEPOIS.
import fs from "node:fs";
import path from "node:path";
import { test, extrairDepois, abrirCapacidade, estadoDasSemanas, novaPagina, avancarSemanas, ariaReguas, PASTA_REF, type PerfilId } from "./comum";

test.describe.configure({ mode: "serial" });

for (const perfil of ["admin", "capacidade", "capprev", "financeiro"] as PerfilId[]) {
  test(`referência integração — ${perfil}`, async ({ browser }) => {
    fs.mkdirSync(PASTA_REF, { recursive: true });
    const { ctx, page } = await novaPagina(browser, perfil);
    await abrirCapacidade(page);
    const estado = await estadoDasSemanas(page, extrairDepois);
    fs.writeFileSync(path.join(PASTA_REF, `ref-${perfil}.json`), JSON.stringify(estado, null, 2));
    fs.writeFileSync(path.join(PASTA_REF, `ref-${perfil}-reguas-21-12.json`), JSON.stringify(await ariaReguas(page), null, 2));
    if (perfil === "admin") {
      await page.getByRole("button", { name: "Ocultar valores" }).click();
      await page.waitForTimeout(300);
      fs.writeFileSync(path.join(PASTA_REF, "ref-admin-privado-21-12.json"), JSON.stringify(await extrairDepois(page), null, 2));
    }
    await ctx.close();
  });
}

test("referência integração — sem a permissão capacidade", async ({ browser }) => {
  const { ctx, page } = await novaPagina(browser, "usuario1");
  await page.goto("/capacidade");
  await page.getByText("Você não tem permissão para acessar esta área.").waitFor({ timeout: 90_000 });
  fs.writeFileSync(path.join(PASTA_REF, "ref-acesso-usuario1.txt"), "Você não tem permissão para acessar esta área.");
  await ctx.close();
  void avancarSemanas;
});
