// Fase 9 (G/H): POUCAS capturas antes/depois (E2E_ROTULO=antes|depois) em C:\dev\Sittech-Fase9\refinos\capturas\.
// Banco sintético (sittech_f9_ui_fin): nenhum dado real aparece nas imagens.
import fs from "node:fs";
import path from "node:path";
import { test } from "@playwright/test";
import { abrir, paginaDe } from "../comum";

const PASTA = "C:/dev/Sittech-Fase9/refinos/capturas";
const ROT = process.env.E2E_ROTULO || "depois";
const CAPTURAS = [
  { id: "inicio", url: "/", w: 1440, h: 900, cheia: false },
  { id: "bi", url: "/?aba=bi", w: 1440, h: 900, cheia: true },
  { id: "capacidade-390", url: "/capacidade", w: 390, h: 844, cheia: false },
];

test("capturas", async ({ browser }) => {
  fs.mkdirSync(PASTA, { recursive: true });
  for (const c of CAPTURAS) {
    const { page, fechar } = await paginaDe(browser, "admin", { w: c.w, h: c.h });
    await abrir(page, c.url);
    await page.waitForTimeout(2500);
    await page.screenshot({ path: path.join(PASTA, `${c.id}-${ROT}.png`), fullPage: c.cheia });
    await fechar();
  }
  // diálogo de confirmação (só existe no DEPOIS): abre e CANCELA, nada é gravado
  if (ROT !== "antes") {
    const { page, fechar } = await paginaDe(browser, "admin", { w: 1440, h: 900 });
    await abrir(page, "/?aba=custos");
    await page.waitForTimeout(2000);
    await page.getByTitle("Excluir").first().click();
    await page.locator("[data-f9-confirmar]").waitFor();
    await page.screenshot({ path: path.join(PASTA, `confirmacao-${ROT}.png`) });
    await page.getByRole("button", { name: "Cancelar" }).click();
    await fechar();
  }
});
